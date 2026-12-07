import { Hono } from "hono";
import { cors } from "hono/cors";
import { z } from "zod";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { auth } from "./auth";
import { currencies, quoteSchema, settlement } from "./money";
import { evaluate } from "./tapeout";
import { isLocale, localeCapabilities, supportedLocales } from "./locales";
import { ConfiguredBundlerAdapter, validateUserOperation, type UserOperation } from "./providers";
import { runIndexer } from "./indexer";
import { indexerHealth, indexerTokenValid, runIndexerWithLease } from "./indexer-run";
import { D8, readiness } from "./config";
import { circuits, DEPLOYER, evaluateCircuit, PROCESSOR } from "./circuits";
import type { Context, Env } from "./env";
import { takeToken, type LimiterNamespace } from "./limiter";
import { handleMcp } from "./mcp";
import { OFFICIAL_ACCOUNTS } from "./decisions";
import { readInstruction, namedCurrencies, type Reading } from "../../frontend/lib/payment-intent";
import { checkAudio, classifyProvider, classifyThrown, MAX_TRANSCRIBE_BODY, publicMessage } from "./voice";
export { RateLimiter } from "./limiter";
import { createHostedSeller } from "../../protocol/x402-hosted.mjs";
import { verifyMessage } from "viem";

const app = new Hono<Context>();
type Db = SupabaseClient;

class HttpError extends Error {
  constructor(public readonly status: 400 | 401 | 403 | 404 | 409 | 413 | 429 | 503, message: string) { super(message); }
}

const rateBuckets = new Map<string, { count: number; reset: number }>();
const demoRates: Record<(typeof currencies)[number], number> = { USD: 1, NGN: 1350, GBP: 0.78, EUR: 0.92, GHS: 12 };

app.use("*", cors({
  origin: (origin, c) => {
    const allowed = c.env.ALLOWED_ORIGIN || "http://localhost:3000";
    return !origin || origin === allowed ? allowed : "";
  },
  allowHeaders: ["Authorization", "Content-Type", "Idempotency-Key", "X-Request-ID", "Payment-Signature"],
  exposeHeaders: ["Payment-Required", "Payment-Response"],
  allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  maxAge: 600,
}));

app.use("*", async (c, next) => {
  const requestId = c.req.header("X-Request-ID")?.slice(0, 80) || crypto.randomUUID();
  c.set("requestId", requestId);
  c.header("Cache-Control", "no-store");
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  c.header("Referrer-Policy", "no-referrer");
  c.header("X-Frame-Options", "DENY");
  c.header("X-Request-ID", requestId);
  // Only the transcription upload gets its own larger ceiling; every other route keeps the global limit.
  const maxBody = c.req.path === "/v1/voice/transcribe" && c.req.method === "POST" ? MAX_TRANSCRIBE_BODY : Number(c.env.MAX_BODY_BYTES || 1_000_000);
  const length = Number(c.req.header("Content-Length") || 0);
  if (length > maxBody) throw new HttpError(413, "Request body too large");
  // Overall per-client ceiling on the API, in addition to tighter per-route limits.
  if (c.req.path.startsWith("/v1/") && c.req.method !== "OPTIONS") await rateLimit(c, "api", 120, 60_000);
  await next();
});

app.onError((error, c) => {
  const status = error instanceof HttpError ? error.status : 503;
  if (!(error instanceof HttpError)) console.error(JSON.stringify({ requestId: c.get("requestId"), error: "internal" }));
  return c.json({ error: error instanceof HttpError ? error.message : "Service unavailable or request invalid", requestId: c.get("requestId") }, status);
});
app.notFound((c) => c.json({ error: "Not found", requestId: c.get("requestId") }, 404));

function db(env: Env): Db {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new HttpError(503, "Database is not configured");
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

function localWindow(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.reset <= now) { rateBuckets.set(key, { count: 1, reset: now + windowMs }); return true; }
  return ++bucket.count <= max;
}

async function rateLimit(c: { req: { header(name: string): string | undefined }; env: Env; header?(name: string, value: string): void }, name: string, max: number, windowMs: number) {
  const client = c.req.header("CF-Connecting-IP") || c.req.header("X-Forwarded-For") || "unknown";
  const result = await takeToken(c.env.LIMITER as LimiterNamespace | undefined, client, name, max, windowMs, () => localWindow(`${name}:${client}`, max, windowMs));
  if (!result.ok) {
    if (result.retryAfter) c.header?.("Retry-After", String(result.retryAfter));
    throw new HttpError(429, "Too many requests; try again shortly");
  }
}

app.get("/v1/x402/report", async (c) => {
  if (c.env.X402_ENABLED !== "true") return c.notFound();
  // Fail closed: an enabled seller with incomplete or invalid configuration does not run.
  if (readiness(c.env).capabilities.x402 !== "configured") throw new HttpError(503, "Paid report is not fully configured");
  await rateLimit(c, "x402-report", 30, 60_000);
  return createHostedSeller(c.env,{
    verifyAttribution:({actor,message,signature})=>verifyMessage({address:actor,message,signature}),
  })(c.req.raw);
});

async function json<T>(c: { req: { json(): Promise<unknown> } }, schema: z.ZodType<T>): Promise<T> {
  let body: unknown;
  try { body = await c.req.json(); } catch { throw new HttpError(400, "Invalid JSON body"); }
  const result = schema.safeParse(body);
  if (!result.success) throw new HttpError(400, "Invalid request");
  return result.data;
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

let cached: { key: string; rates: Record<string, number>; timestamp: number; source: string; live: boolean } | undefined;
async function rates(env: Env) {
  if (!env.OPEN_EXCHANGE_RATES_APP_ID) {
    if (env.LIVE_ENABLED === "true") throw new HttpError(503, "FX provider is not configured for live mode");
    return { rates: demoRates, timestamp: Date.now(), source: "deterministic-test-adapter", live: false };
  }
  if (cached && cached.key === env.OPEN_EXCHANGE_RATES_APP_ID && Date.now() - cached.timestamp < 60_000) return cached;
  const url = new URL("https://openexchangerates.org/api/latest.json");
  url.searchParams.set("app_id", env.OPEN_EXCHANGE_RATES_APP_ID);
  url.searchParams.set("symbols", currencies.join(","));
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new HttpError(503, "FX service failed");
  const result = await response.json() as { rates?: Record<string, number>; timestamp?: number };
  if (!result.rates || !Number.isFinite(result.timestamp) || Math.abs(Date.now() - Number(result.timestamp) * 1000) > 24 * 60 * 60 * 1000) throw new HttpError(503, "Stale FX rates");
  const safe = Object.fromEntries(currencies.map((currency) => {
    const value = result.rates?.[currency];
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) throw new HttpError(503, "Invalid FX rate");
    return [currency, value];
  }));
  cached = { key: env.OPEN_EXCHANGE_RATES_APP_ID, rates: safe, timestamp: Number(result.timestamp) * 1000, source: "open-exchange-rates", live: true };
  return cached;
}

function requireIdempotency(c: { req: { header(name: string): string | undefined } }) {
  const key = c.req.header("Idempotency-Key");
  if (!key || key.length < 8 || key.length > 128) throw new HttpError(400, "Idempotency-Key is required");
  return key;
}

// Capabilities are reported separately so authentication never depends on settlement readiness.
app.get("/health", (c) => {
  const r = readiness(c.env);
  const caps = r.capabilities;
  return c.json({
    ok: true, service: "nweta-api", live: caps.settlement === "configured", configValid: r.valid,
    // Boolean view kept for existing clients; true only when the capability is fully configured.
    capabilities: {
      authentication: caps.authentication === "configured",
      database: caps.database === "configured",
      transcription: caps.transcription === "configured",
      mainnetReadOnly: caps.mainnetReadOnly === "configured",
      settlement: caps.settlement === "configured",
      x402: caps.x402 === "configured",
      strictRateLimit: Boolean(c.env.LIMITER),
    },
    // Detailed status: operational | configured | disabled | missing | awaiting-deployment | unavailable. No secret values.
    status: caps,
    problems: r.errors,
  });
});

const draftTerms = z.object({
  kind: z.enum(["agent", "personal", "family", "business"]),
  agent: z.string().regex(/^0x[0-9a-fA-F]{40}$/).optional(),
  approver: z.string().regex(/^0x[0-9a-fA-F]{40}$/).optional(),
  recipient: z.string().regex(/^0x[0-9a-fA-F]{40}$/).optional(),
  task: z.string().trim().max(500),
  budget: z.string().regex(/^\d{1,10}$/), cap: z.string().regex(/^\d{1,10}$/), reserve: z.string().regex(/^\d{1,10}$/),
  approvalThreshold: z.string().regex(/^\d{1,10}$/), allowance: z.string().regex(/^\d{1,10}$/),
  starts: z.string().regex(/^\d{1,10}$/), ends: z.string().regex(/^\d{1,10}$/),
}).strict().refine((t) => BigInt(t.cap) <= BigInt(t.budget) && BigInt(t.starts) < BigInt(t.ends) && BigInt(t.allowance) > 0n, "Terms are inconsistent: the cap must not exceed the budget, the start must precede the end, and the allowance must be positive");

app.get("/v1/agreements/drafts", auth, async (c) => {
  const { data, error } = await db(c.env).from("agreement_drafts").select("id,title,terms,created_at,updated_at").eq("subject", c.get("subject")).order("updated_at", { ascending: false }).limit(50);
  if (error) throw new HttpError(503, "Draft service unavailable");
  return c.json({ drafts: data || [] });
});

app.post("/v1/agreements/drafts", auth, async (c) => {
  await rateLimit(c, "drafts", 20, 60_000);
  const payload = await json(c, z.object({ id: z.string().uuid().optional(), title: z.string().trim().min(1).max(120), terms: draftTerms }).strict());
  const database = db(c.env);
  if (payload.id) {
    const { data, error } = await database.from("agreement_drafts").update({ title: payload.title, terms: payload.terms, updated_at: new Date().toISOString() }).eq("id", payload.id).eq("subject", c.get("subject")).select("id").maybeSingle();
    if (error) throw new HttpError(503, "Draft service unavailable");
    if (!data) throw new HttpError(404, "Draft not found");
    return c.json({ id: data.id });
  }
  const { count } = await database.from("agreement_drafts").select("id", { count: "exact", head: true }).eq("subject", c.get("subject"));
  if ((count || 0) >= 50) throw new HttpError(409, "Draft limit reached; delete an older draft first");
  const { data, error } = await database.from("agreement_drafts").insert({ subject: c.get("subject"), title: payload.title, terms: payload.terms }).select("id").single();
  if (error) throw new HttpError(503, "Draft service unavailable");
  return c.json({ id: data.id }, 201);
});

app.delete("/v1/agreements/drafts/:id", auth, async (c) => {
  const id = c.req.param("id");
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(400, "Invalid draft id");
  const { error } = await db(c.env).from("agreement_drafts").delete().eq("id", id).eq("subject", c.get("subject"));
  if (error) throw new HttpError(503, "Draft service unavailable");
  return c.json({ ok: true });
});

app.get("/v1/network/status", async (c) => {
  await rateLimit(c, "network", 30, 60_000);
  const r = readiness(c.env);
  return c.json({ chainId: D8.chainId, rpcConfigured: Boolean(c.env.XLAYER_RPC_URL), architecture: "d8", processor: D8.processor, usdc: D8.usdc,
    circuits: D8.circuits, root: D8.root, agreementAccount: r.capabilities.agreementAccount, settlement: r.capabilities.settlement, live: r.capabilities.settlement === "configured" });
});

app.get("/v1/rates", async (c) => {
  await rateLimit(c, "rates", 30, 60_000);
  const result = await rates(c.env);
  return c.json({ rates: result.rates, asOf: new Date(result.timestamp).toISOString(), source: result.source, indicative: true, live: result.live });
});

app.post("/v1/quotes", auth, async (c) => {
  await rateLimit(c, "quotes", 30, 60_000);
  const payload = await json(c, quoteSchema);
  const result = await rates(c.env);
  const rate = result.rates[payload.currency];
  return c.json({ id: crypto.randomUUID(), units: settlement(payload.amount, rate), asset: "USDC", rate, source: result.source, quotedAt: new Date(result.timestamp).toISOString(), expiresAt: new Date(Date.now() + 60_000).toISOString(), indicative: true, live: result.live });
});

app.get("/v1/profile", auth, async (c) => {
  const { data, error } = await db(c.env).from("profiles").select("display_name,currency,language,large_text,audio").eq("subject", c.get("subject")).maybeSingle();
  if (error) throw new HttpError(503, "Profile service unavailable");
  return c.json({ profile: data });
});

app.patch("/v1/profile", auth, async (c) => {
  const payload = await json(c, z.object({ display_name: z.string().trim().min(1).max(80), currency: z.enum(currencies), language: z.enum(supportedLocales), large_text: z.boolean(), audio: z.boolean() }).strict());
  const { error } = await db(c.env).from("profiles").upsert({ subject: c.get("subject"), ...payload, updated_at: new Date().toISOString() });
  if (error) throw new HttpError(503, "Profile service unavailable");
  return c.json({ ok: true });
});

app.get("/v1/contacts", auth, async (c) => {
  const { data, error } = await db(c.env).from("contacts").select("id,name,address,created_at").eq("subject", c.get("subject")).order("name");
  if (error) throw new HttpError(503, "Contact service unavailable");
  return c.json({ contacts: data || [] });
});

app.post("/v1/contacts", auth, async (c) => {
  const payload = await json(c, z.object({ name: z.string().trim().min(1).max(80), address: z.string().regex(/^0x[0-9a-fA-F]{40}$/) }).strict());
  const { error } = await db(c.env).from("contacts").upsert({ subject: c.get("subject"), name: payload.name, address: payload.address.toLowerCase() }, { onConflict: "subject,address" });
  if (error) throw new HttpError(503, "Contact service unavailable");
  return c.json({ ok: true }, 201);
});

app.delete("/v1/contacts/:address", auth, async (c) => {
  const address = c.req.param("address");
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) throw new HttpError(400, "Invalid contact address");
  const { error } = await db(c.env).from("contacts").delete().eq("subject", c.get("subject")).eq("address", address.toLowerCase());
  if (error) throw new HttpError(503, "Contact service unavailable");
  return c.json({ ok: true });
});

const paymentPrepareSchema = z.object({ recipient: z.string().regex(/^0x[0-9a-fA-F]{40}$/), amount: z.string().regex(/^\d{1,12}(\.\d{1,6})?$/), currency: z.enum(currencies) }).strict();
app.post("/v1/payments/prepare", auth, async (c) => {
  const key = requireIdempotency(c);
  const payload = await json(c, paymentPrepareSchema);
  const result = await rates(c.env);
  const units = settlement(payload.amount, result.rates[payload.currency]);
  const database = db(c.env);
  const subject = c.get("subject");
  const hash = await sha256(JSON.stringify(payload));
  const existing = await database.from("idempotency_keys").select("request_hash,response").eq("subject", subject).eq("key", key).maybeSingle();
  if (existing.error) throw new HttpError(503, "Payment service unavailable");
  if (existing.data) {
    if (existing.data.request_hash !== hash) throw new HttpError(409, "Idempotency key was already used for another request");
    return c.json(existing.data.response);
  }
  const intent = { id: crypto.randomUUID(), subject, recipient: payload.recipient.toLowerCase(), currency: payload.currency, entered_amount: payload.amount, amount_units: units, quote_source: result.source, quote_rate: result.rates[payload.currency], quote_at: new Date(result.timestamp).toISOString(), quote_expires_at: new Date(Date.now() + 60_000).toISOString(), state: "reviewed" };
  const inserted = await database.from("payment_intents").insert(intent).select("*").single();
  if (inserted.error) throw new HttpError(503, "Payment service unavailable");
  const response = { intent: inserted.data, requiresReview: true, live: result.live };
  const stored = await database.from("idempotency_keys").insert({ subject, key, request_hash: hash, response, expires_at: new Date(Date.now() + 86_400_000).toISOString() });
  if (stored.error) throw new HttpError(503, "Payment service unavailable");
  return c.json(response, 201);
});

app.post("/v1/payments/submit", auth, async (c) => {
  const key = requireIdempotency(c);
  const payload = await json(c, z.object({ intent_id: z.string().uuid(), operation: z.object({ sender: z.string(), nonce: z.string(), callData: z.string(), signature: z.string(), chainId: z.number().int() }).strict() }).strict());
  if (c.env.LIVE_ENABLED !== "true") throw new HttpError(503, "Live settlement is disabled; demo mode cannot move funds");
  // ERC-4337 bundler submission belongs to the legacy vault path, not d8. Enabling d8 settlement
  // (LIVE_ENABLED) must never activate it; it stays closed unless separately and explicitly enabled.
  if (c.env.ACCOUNT_ABSTRACTION_ENABLED !== "true") throw new HttpError(503, "Account-abstraction submission is not part of the active d8 architecture");
  const database = db(c.env);
  const { data: intent, error } = await database.from("payment_intents").select("*").eq("id", payload.intent_id).eq("subject", c.get("subject")).maybeSingle();
  if (error) throw new HttpError(503, "Payment service unavailable");
  if (!intent) throw new HttpError(404, "Payment intent not found");
  if (intent.state !== "reviewed" && intent.state !== "authorized") throw new HttpError(409, "Payment intent is no longer executable");
  const operation = payload.operation as UserOperation;
  validateUserOperation(operation, Number(c.env.CHAIN_ID));
  const result = await new ConfiguredBundlerAdapter(c.env).submit(operation);
  if (result.status !== "submitted") throw new HttpError(503, result.reason || "Bundler rejected the operation");
  const updated = await database.from("payment_intents").update({ state: "submitted", operation_id: result.operationId, user_operation_hash: result.userOperationHash, idempotency_key: key, updated_at: new Date().toISOString() }).eq("id", intent.id).eq("subject", c.get("subject")).eq("state", intent.state).select("*").single();
  if (updated.error) throw new HttpError(503, "Payment service unavailable");
  return c.json({ intent: updated.data, status: "submitted" });
});

app.get("/v1/payments/:id", auth, async (c) => {
  const { data, error } = await db(c.env).from("payment_intents").select("*").eq("id", c.req.param("id")).eq("subject", c.get("subject")).maybeSingle();
  if (error) throw new HttpError(503, "Payment service unavailable");
  if (!data) throw new HttpError(404, "Payment intent not found");
  return c.json({ intent: data });
});

app.get("/v1/transactions", auth, async (c) => {
  const limit = Math.min(Math.max(Number(c.req.query("limit") || 25), 1), 100);
  const { data, error } = await db(c.env).from("transaction_index").select("*").eq("subject", c.get("subject")).order("block_number", { ascending: false }).range(0, limit - 1);
  if (error) throw new HttpError(503, "History service unavailable");
  return c.json({ transactions: data || [], nextCursor: null });
});

app.get("/v1/transactions/:id", auth, async (c) => {
  const { data, error } = await db(c.env).from("transaction_index").select("*").eq("id", c.req.param("id")).eq("subject", c.get("subject")).maybeSingle();
  if (error) throw new HttpError(503, "History service unavailable");
  if (!data) throw new HttpError(404, "Transaction not found");
  return c.json({ transaction: data });
});

app.get("/v1/requests", auth, async (c) => {
  const { data, error } = await db(c.env).from("payment_requests").select("*").eq("subject", c.get("subject")).order("created_at", { ascending: false });
  if (error) throw new HttpError(503, "Request service unavailable");
  return c.json({ requests: data || [] });
});

app.post("/v1/requests", auth, async (c) => {
  const payload = await json(c, z.object({ recipient: z.string().regex(/^0x[0-9a-fA-F]{40}$/), amount: z.string().regex(/^\d{1,12}(\.\d{1,6})?$/), currency: z.enum(currencies), expires_at: z.string().datetime() }).strict());
  if (new Date(payload.expires_at) <= new Date()) throw new HttpError(400, "Request expiry must be in the future");
  const token = crypto.randomUUID();
  const { data, error } = await db(c.env).from("payment_requests").insert({ id: crypto.randomUUID(), subject: c.get("subject"), ...payload, recipient: payload.recipient.toLowerCase(), status: "open", share_token_hash: await sha256(token) }).select("*").single();
  if (error) throw new HttpError(503, "Request service unavailable");
  return c.json({ request: data, token }, 201);
});

app.patch("/v1/requests/:id", auth, async (c) => {
  const payload = await json(c, z.object({ status: z.enum(["open", "revoked", "paid"]) }).strict());
  const { data, error } = await db(c.env).from("payment_requests").update({ status: payload.status, updated_at: new Date().toISOString() }).eq("id", c.req.param("id")).eq("subject", c.get("subject")).select("*").maybeSingle();
  if (error) throw new HttpError(503, "Request service unavailable");
  if (!data) throw new HttpError(404, "Request not found");
  return c.json({ request: data });
});

app.get("/v1/notifications", auth, async (c) => {
  const { data, error } = await db(c.env).from("notifications").select("id,type,title,body,read_at,created_at").eq("subject", c.get("subject")).order("created_at", { ascending: false }).range(0, 49);
  if (error) throw new HttpError(503, "Notification service unavailable");
  return c.json({ notifications: data || [] });
});

app.post("/v1/notifications/:id/read", auth, async (c) => {
  const { error } = await db(c.env).from("notifications").update({ read_at: new Date().toISOString() }).eq("id", c.req.param("id")).eq("subject", c.get("subject"));
  if (error) throw new HttpError(503, "Notification service unavailable");
  return c.json({ ok: true });
});

app.get("/v1/notification-preferences", auth, async (c) => {
  const { data, error } = await db(c.env).from("notification_preferences").select("in_app,email,push").eq("subject", c.get("subject")).maybeSingle();
  if (error) throw new HttpError(503, "Notification service unavailable");
  return c.json({ preferences: data || { in_app: true, email: false, push: false } });
});

app.patch("/v1/notification-preferences", auth, async (c) => {
  const payload = await json(c, z.object({ in_app: z.boolean(), email: z.boolean(), push: z.boolean() }).strict());
  const { error } = await db(c.env).from("notification_preferences").upsert({ subject: c.get("subject"), ...payload, updated_at: new Date().toISOString() });
  if (error) throw new HttpError(503, "Notification service unavailable");
  return c.json({ ok: true });
});

app.post("/v1/support", auth, async (c) => {
  await rateLimit(c, "support", 5, 60_000);
  const payload = await json(c, z.object({ category: z.enum(["question", "bug", "privacy"]), message: z.string().trim().min(1).max(2_000) }).strict());
  const { error } = await db(c.env).from("support_requests").insert({ subject: c.get("subject"), ...payload });
  if (error) throw new HttpError(503, "Support service unavailable");
  return c.json({ ok: true }, 201);
});

app.post("/v1/account/challenge", auth, async (c) => {
  const payload = await json(c, z.object({ account_address: z.string().regex(/^0x[0-9a-fA-F]{40}$/) }).strict());
  const nonce = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 5 * 60_000).toISOString();
  const { error } = await db(c.env).from("ownership_challenges").insert({ subject: c.get("subject"), account_address: payload.account_address.toLowerCase(), nonce_hash: await sha256(nonce), expires_at: expiresAt });
  if (error) throw new HttpError(503, "Account service unavailable");
  return c.json({ nonce, expiresAt, account: payload.account_address.toLowerCase() }, 201);
});

app.post("/v1/account/register", auth, async (c) => {
  const payload = await json(c, z.object({ account_address: z.string().regex(/^0x[0-9a-fA-F]{40}$/), owner_address: z.string().regex(/^0x[0-9a-fA-F]{40}$/), nonce: z.string().min(16).max(200), signature: z.string().regex(/^0x[0-9a-fA-F]+$/), chain_id: z.number().int() }).strict());
  if (payload.chain_id !== Number(c.env.CHAIN_ID)) throw new HttpError(400, "Wrong account network");
  const database = db(c.env);
  const challenge = await database.from("ownership_challenges").select("id,expires_at,used_at,account_address").eq("subject", c.get("subject")).eq("nonce_hash", await sha256(payload.nonce)).maybeSingle();
  if (challenge.error) throw new HttpError(503, "Account service unavailable");
  if (!challenge.data || challenge.data.used_at || new Date(challenge.data.expires_at) <= new Date() || challenge.data.account_address !== payload.account_address.toLowerCase()) throw new HttpError(400, "Ownership challenge is invalid or expired");
  if (c.env.LIVE_ENABLED !== "true") return c.json({ verified: false, live: false, reason: "Demo mode does not register a live account or accept signatures." }, 409);
  if (!c.env.XLAYER_RPC_URL) throw new HttpError(503, "Account verifier is not configured");
  // Signature verification must use the configured account/factory verifier;
  // never mark a client-provided signature as proof by itself.
  throw new HttpError(503, "On-chain account verifier is not enabled");
});

app.get("/v1/safety/policies", auth, async (c) => {
  const { data, error } = await db(c.env).from("safety_policies").select("*").eq("subject", c.get("subject")).maybeSingle();
  if (error) throw new HttpError(503, "Safety service unavailable");
  return c.json({ policy: data });
});

app.post("/v1/safety/policies/prepare", auth, async (c) => {
  const payload = await json(c, z.object({ daily_limit_units: z.string().regex(/^\d+$/), single_limit_units: z.string().regex(/^\d+$/), approval_threshold_units: z.string().regex(/^\d+$/), guardian_address: z.string().regex(/^0x[0-9a-fA-F]{40}$/).nullable() }).strict());
  const daily = BigInt(payload.daily_limit_units); const single = BigInt(payload.single_limit_units); const threshold = BigInt(payload.approval_threshold_units);
  if (daily <= 0n || single <= 0n || single > daily || threshold <= 0n) throw new HttpError(400, "Invalid safety policy");
  return c.json({ action: "schedulePolicy", payload: { ...payload, readyAt: new Date(Date.now() + 86_400_000).toISOString() }, requiresOwnerSignature: true, live: c.env.LIVE_ENABLED === "true" });
});

app.get("/v1/safety/guardians", auth, async (c) => {
  const { data, error } = await db(c.env).from("guardian_invites").select("id,guardian_address,scope,expires_at,status,created_at").eq("owner_subject", c.get("subject")).order("created_at", { ascending: false });
  if (error) throw new HttpError(503, "Guardian service unavailable");
  return c.json({ guardians: data || [] });
});

app.post("/v1/safety/guardians", auth, async (c) => {
  const payload = await json(c, z.object({ guardian_address: z.string().regex(/^0x[0-9a-fA-F]{40}$/), scope: z.enum(["payment-approval", "recovery"]), expires_at: z.string().datetime() }).strict());
  if (new Date(payload.expires_at) <= new Date()) throw new HttpError(400, "Invite expiry must be in the future");
  const token = crypto.randomUUID();
  const { data, error } = await db(c.env).from("guardian_invites").insert({ owner_subject: c.get("subject"), guardian_address: payload.guardian_address.toLowerCase(), scope: payload.scope, expires_at: payload.expires_at, token_hash: await sha256(token) }).select("id,guardian_address,scope,expires_at,status,created_at").single();
  if (error) throw new HttpError(503, "Guardian service unavailable");
  return c.json({ invite: data, token }, 201);
});

app.get("/v1/safety/approvals", auth, async (c) => {
  const database = db(c.env);
  const [owned, incoming] = await Promise.all([
    database.from("safety_approvals").select("*").eq("owner_subject", c.get("subject")),
    database.from("safety_approvals").select("*").eq("approver_subject", c.get("subject")),
  ]);
  if (owned.error || incoming.error) throw new HttpError(503, "Approval service unavailable");
  const byId = new Map([...(owned.data || []), ...(incoming.data || [])].map((approval) => [approval.id, approval]));
  return c.json({ approvals: [...byId.values()].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))) });
});

app.post("/v1/safety/approvals", auth, async (c) => {
  const payload = await json(c, z.object({ intent_id: z.string().uuid(), approver_address: z.string().regex(/^0x[0-9a-fA-F]{40}$/), digest: z.string().regex(/^0x[0-9a-fA-F]{64}$/), expires_at: z.string().datetime() }).strict());
  if (new Date(payload.expires_at) <= new Date()) throw new HttpError(400, "Approval expiry must be in the future");
  const { data, error } = await db(c.env).from("safety_approvals").insert({ ...payload, owner_subject: c.get("subject"), state: "pending" }).select("*").single();
  if (error) throw new HttpError(503, "Approval service unavailable");
  return c.json({ approval: data }, 201);
});

app.post("/v1/safety/approvals/:id/respond", auth, async (c) => {
  const payload = await json(c, z.object({ decision: z.enum(["approved", "declined"]), signature: z.string().regex(/^0x[0-9a-fA-F]+$/) }).strict());
  const { data, error } = await db(c.env).from("safety_approvals").update({ state: payload.decision, approver_subject: c.get("subject"), responded_at: new Date().toISOString() }).eq("id", c.req.param("id")).eq("state", "pending").select("*").maybeSingle();
  if (error) throw new HttpError(503, "Approval service unavailable");
  if (!data) throw new HttpError(404, "Approval not found or already answered");
  return c.json({ approval: data, signatureAccepted: false, message: "The contract must verify this exact signed response before execution." });
});

app.get("/v1/recovery", auth, async (c) => {
  const { data, error } = await db(c.env).from("recovery_requests").select("*").eq("subject", c.get("subject")).order("created_at", { ascending: false });
  if (error) throw new HttpError(503, "Recovery service unavailable");
  return c.json({ recovery: data || [] });
});

app.post("/v1/recovery", auth, async (c) => {
  const payload = await json(c, z.object({ account_address: z.string().regex(/^0x[0-9a-fA-F]{40}$/), new_owner_address: z.string().regex(/^0x[0-9a-fA-F]{40}$/), threshold: z.number().int().min(1).max(8) }).strict());
  if (payload.account_address.toLowerCase() === payload.new_owner_address.toLowerCase()) throw new HttpError(400, "New signer must be different");
  const { data, error } = await db(c.env).from("recovery_requests").insert({ subject: c.get("subject"), ...payload, ready_at: new Date(Date.now() + 86_400_000).toISOString(), state: "pending" }).select("*").single();
  if (error) throw new HttpError(503, "Recovery service unavailable");
  return c.json({ recovery: data }, 201);
});

app.post("/v1/recovery/:id/respond", auth, async (c) => {
  const payload = await json(c, z.object({ action: z.enum(["approve", "cancel", "execute"]), signature: z.string().regex(/^0x[0-9a-fA-F]+$/) }).strict());
  if (payload.action === "execute" && c.env.LIVE_ENABLED !== "true") throw new HttpError(503, "Live recovery is disabled in demo mode");
  const state = payload.action === "cancel" ? "canceled" : payload.action === "execute" ? "executed" : "pending";
  const { data, error } = await db(c.env).from("recovery_requests").update({ state, updated_at: new Date().toISOString(), approvals: payload.action === "approve" ? 1 : undefined }).eq("id", c.req.param("id")).eq("subject", c.get("subject")).eq("state", "pending").select("*").maybeSingle();
  if (error) throw new HttpError(503, "Recovery service unavailable");
  if (!data) throw new HttpError(404, "Recovery request not found or already closed");
  return c.json({ recovery: data, signatureAccepted: false, message: "The account contract must verify the threshold and delay." });
});

app.post("/v1/receipts/:id/share", auth, async (c) => {
  const payload = await json(c, z.object({ expires_at: z.string().datetime() }).strict());
  if (new Date(payload.expires_at) <= new Date()) throw new HttpError(400, "Share expiry must be in the future");
  const receipt = await db(c.env).from("receipts").select("id").eq("id", c.req.param("id")).eq("subject", c.get("subject")).maybeSingle();
  if (receipt.error) throw new HttpError(503, "Receipt service unavailable");
  if (!receipt.data) throw new HttpError(404, "Receipt not found");
  const token = crypto.randomUUID();
  const { error } = await db(c.env).from("receipt_shares").insert({ subject: c.get("subject"), receipt_id: c.req.param("id"), token_hash: await sha256(token), expires_at: payload.expires_at });
  if (error) throw new HttpError(503, "Receipt service unavailable");
  return c.json({ token, expiresAt: payload.expires_at }, 201);
});

app.delete("/v1/receipts/:id/share", auth, async (c) => {
  const { error } = await db(c.env).from("receipt_shares").update({ revoked_at: new Date().toISOString() }).eq("id", c.req.param("id")).eq("subject", c.get("subject"));
  if (error) throw new HttpError(503, "Receipt service unavailable");
  return c.json({ ok: true });
});

app.get("/v1/public/pay/:token", async (c) => {
  const { data, error } = await db(c.env).from("payment_requests").select("amount,currency,recipient,expires_at,status").eq("share_token_hash", await sha256(c.req.param("token"))).maybeSingle();
  if (error) throw new HttpError(503, "Public request service unavailable");
  if (!data || data.status !== "open" || new Date(data.expires_at) <= new Date()) throw new HttpError(404, "Request expired or unavailable");
  return c.json({ amount: data.amount, currency: data.currency, recipient: data.recipient, expiresAt: data.expires_at });
});

app.get("/v1/public/receipt/:token", async (c) => {
  const share = await db(c.env).from("receipt_shares").select("receipt_id,expires_at,revoked_at").eq("token_hash", await sha256(c.req.param("token"))).maybeSingle();
  if (share.error) throw new HttpError(503, "Public receipt service unavailable");
  if (!share.data || share.data.revoked_at || new Date(share.data.expires_at) <= new Date()) throw new HttpError(404, "Receipt expired or unavailable");
  const receipt = await db(c.env).from("receipts").select("status,tx_hash,created_at").eq("id", share.data.receipt_id).maybeSingle();
  if (receipt.error || !receipt.data) throw new HttpError(404, "Receipt unavailable");
  return c.json({ receipt: receipt.data, expiresAt: share.data.expires_at });
});

app.post("/v1/push-subscriptions", auth, async (c) => {
  const payload = await json(c, z.object({ endpoint: z.string().url().max(2_000), keys: z.object({ p256dh: z.string().min(16).max(500), auth: z.string().min(8).max(200) }).strict() }).strict());
  const { error } = await db(c.env).from("notification_subscriptions").upsert({ subject: c.get("subject"), endpoint: payload.endpoint, endpoint_hash: await sha256(payload.endpoint), key_p256dh: payload.keys.p256dh, key_auth: payload.keys.auth, revoked_at: null }, { onConflict: "subject,endpoint_hash" });
  if (error) throw new HttpError(503, "Push service unavailable");
  return c.json({ ok: true }, 201);
});

app.delete("/v1/push-subscriptions", auth, async (c) => {
  const endpoint = c.req.query("endpoint");
  if (!endpoint) throw new HttpError(400, "Endpoint is required");
  const { error } = await db(c.env).from("notification_subscriptions").update({ revoked_at: new Date().toISOString() }).eq("subject", c.get("subject")).eq("endpoint_hash", await sha256(endpoint));
  if (error) throw new HttpError(503, "Push service unavailable");
  return c.json({ ok: true });
});

app.post("/v1/webhooks/:provider", async (c) => {
  // No operational webhook provider exists in the d8 architecture; this route is closed.
  if (!c.env.WEBHOOK_SECRET) throw new HttpError(503, "Webhook verification is not configured");
  const signature = c.req.header("X-Nweta-Signature");
  if (!signature) throw new HttpError(401, "Webhook signature required");
  // Provider-specific verification and reconciliation are intentionally kept
  // behind this gate; accepting an unsigned callback would create false funds.
  throw new HttpError(401, `Unrecognized ${c.req.param("provider")} webhook`);
});

// Read-only mainnet evaluation of the registered d8 circuits. Public: no account,
// signing or funds are involved. Strict input sizes, allowlisted IDs, rate limited.
app.get("/v1/circuits", async (c) => {
  await rateLimit(c, "circuits", 60, 60_000);
  c.header("Cache-Control", "public, max-age=300");
  return c.json({ chainId: 196, processor: PROCESSOR, owner: DEPLOYER, circuits, settlement: "not deployed" });
});
app.post("/v1/circuits/:id/evaluate", async (c) => {
  await rateLimit(c, "circuit-eval", 20, 60_000);
  const ip = c.req.header("CF-Connecting-IP") || "unknown";
  if (c.env.PUBLIC_LIMITER && !(await c.env.PUBLIC_LIMITER.limit({ key: `circuit-eval:${ip}` })).success)
    throw new HttpError(429, "Too many requests; try again shortly");
  const payload = await json(c, z.object({ inputs: z.string().max(80), state: z.string().max(8).optional() }).strict());
  try { return c.json(await evaluateCircuit(c.env, c.req.param("id"), payload.inputs, payload.state)); }
  catch (error) {
    if (error instanceof RangeError) throw new HttpError(400, error.message);
    throw new HttpError(503, "X Layer RPC is unavailable or the circuit could not be verified; try again");
  }
});

// Public Proof explorer. Lists only accounts with recorded, verified deployment provenance.
app.get("/v1/proof/decisions", async (c) => {
  await rateLimit(c, "proof", 60, 60_000);
  const q = z.object({ account: z.string().regex(/^0x[0-9a-fA-F]{40}$/).optional(), tx: z.string().regex(/^0x[0-9a-fA-F]{64}$/).optional(), address: z.string().regex(/^0x[0-9a-fA-F]{40}$/).optional(), cursor: z.coerce.number().int().min(0).max(100000).optional() }).strict().safeParse(c.req.query());
  if (!q.success) throw new HttpError(400, "Search by a 0x account or wallet address (40 hex) or a transaction hash (64 hex)");
  c.header("Cache-Control", "public, max-age=30");
  if (OFFICIAL_ACCOUNTS.length === 0)
    return c.json({ accounts: [], items: [], next: null, status: "No Nweta agreement account is deployed yet. Payment decisions appear here once Stage 3 is deployed, verified and recorded." });
  const db = c.env.SUPABASE_URL && c.env.SUPABASE_SERVICE_ROLE_KEY ? createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) : null;
  if (!db) throw new HttpError(503, "The explorer database is not configured");
  const from = q.data.cursor ?? 0;
  let query = db.from("decision_index").select("record,block_number,log_index").eq("chain_id", 196).in("account", OFFICIAL_ACCOUNTS.map((a) => a.address.toLowerCase())).order("block_number", { ascending: false }).order("log_index", { ascending: false }).range(from, from + 19);
  if (q.data.account) query = query.eq("account", q.data.account.toLowerCase());
  if (q.data.tx) query = query.eq("tx_hash", q.data.tx.toLowerCase());
  if (q.data.address) query = query.or(`actor.eq.${q.data.address.toLowerCase()},recipient.eq.${q.data.address.toLowerCase()}`);
  const { data, error } = await query; if (error) throw new HttpError(503, "Explorer unavailable; try again");
  return c.json({ accounts: OFFICIAL_ACCOUNTS, items: data.map((r) => r.record), next: data.length === 20 ? from + 20 : null });
});

// Remote MCP endpoint (Streamable HTTP, stateless). Read-only tools only.
app.post("/mcp", async (c) => {
  await rateLimit(c, "mcp", 60, 60_000);
  const r = await handleMcp(c.env, await c.req.text(), c.req.header("MCP-Protocol-Version"));
  if (r.status === 202) return c.body(null, 202);
  return c.json(r.body as object, r.status as 200);
});
app.on(["GET", "DELETE"], "/mcp", (c) => c.json({ error: "This MCP server is stateless: POST JSON-RPC only" }, 405, { Allow: "POST" }));

app.post("/v1/tapeout/evaluate", auth,async (c) => {
  const payload = await json(c, z.object({ bits: z.array(z.boolean()).length(4) }).strict());
  return c.json(await evaluate(c.env, payload.bits));
});

const aiReading = z.object({ intent: z.enum(["send_money", "unsupported"]), recipient: z.string().max(150), amount: z.string(), currency: z.enum(currencies).or(z.literal("")) }).strict();
/** An AI reading is accepted only if everything it returns was actually said: the recipient appears in the text and the currency is named. */
function checkedAiReading(text: string, raw: unknown): Reading | null {
  const r = aiReading.safeParse(raw);
  if (!r.success || r.data.intent !== "send_money") return null;
  const named = namedCurrencies(text);
  if (named.length !== 1 || r.data.currency !== named[0]) return null;
  const recipient = r.data.recipient.trim();
  if (!recipient || !text.toLowerCase().includes(recipient.toLowerCase())) return null;
  if (!quoteSchema.safeParse({ amount: r.data.amount, currency: r.data.currency }).success || /^0+(\.0+)?$/.test(r.data.amount)) return null;
  return { intent: "send_money", recipient, amount: r.data.amount, currency: named[0] };
}

app.post("/v1/voice/interpret", auth, async (c) => {
  await rateLimit(c, "interpret", 30, 60_000);
  const payload = await json(c, z.object({ text: z.string().trim().min(1).max(500), locale: z.string().optional() }).strict());
  const locale = payload.locale || "en";
  if (!isLocale(locale)) throw new HttpError(400, "Unsupported locale");
  const base = { locale, capability: localeCapabilities[locale], requestId: c.get("requestId") };
  // The shared deterministic reader decides first. A clarification is returned as is: the AI is never asked to fill a gap.
  const reading = readInstruction(payload.text);
  if (reading.intent !== "unsupported" || !c.env.OPENAI_API_KEY) return c.json({ ...reading, source: "rules", ...base });
  let category = "ai_unreadable";
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { Authorization: `Bearer ${c.env.OPENAI_API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ model: "gpt-4o-mini", temperature: 0,
      messages: [{ role: "system", content: `Extract one proposed payment from the user's ${locale} text. Never execute anything. Return JSON with exactly these keys: intent ("send_money" or "unsupported"), recipient (the name exactly as said), amount (a decimal string such as "5000" or "2.50"), currency (one of ${currencies.join(", ")}, only if the user named it, otherwise ""). Do not invent or infer a recipient, amount or currency.` }, { role: "user", content: payload.text }],
      response_format: { type: "json_object" } }), signal: AbortSignal.timeout(20_000) });
    if (!response.ok) category = "ai_status_" + response.status;
    else {
      const raw = await response.json() as { choices?: { message?: { content?: string } }[] };
      const checked = checkedAiReading(payload.text, JSON.parse(raw.choices?.[0]?.message?.content || "{}"));
      if (checked) return c.json({ ...checked, source: "ai-checked", ...base });
    }
  } catch { category = "ai_unavailable"; }
  console.warn(JSON.stringify({ requestId: c.get("requestId"), route: "voice.interpret", category }));
  return c.json({ ...reading, source: "rules", ...base });
});

app.post("/v1/voice/transcribe", auth, async (c) => {
  const requestId = c.get("requestId");
  const fail = (category: string, extra: Record<string, unknown> = {}) => {
    // Sanitized diagnostics only: category, status codes and sizes. Never audio, transcripts, keys or provider bodies.
    console.warn(JSON.stringify({ requestId, route: "voice.transcribe", category, ...extra }));
    const m = publicMessage[category];
    return c.json({ error: m.message, category, requestId }, m.status as 400);
  };
  await rateLimit(c, "transcribe", 6, 60_000);
  if (!c.env.OPENAI_API_KEY) throw new HttpError(503, "Speech transcription is not configured");
  const length = Number(c.req.header("Content-Length") || 0);
  if (length > MAX_TRANSCRIBE_BODY) return fail("audio_too_large", { length });
  if (!/^multipart\/form-data/i.test(c.req.header("Content-Type") || "")) return fail("malformed_upload");
  let form: FormData;
  try { form = await c.req.formData(); } catch { return fail("malformed_upload"); }
  const check = await checkAudio(form.get("audio"));
  const file = form.get("audio") as File | null;
  if (!check.ok) return fail(check.category, { size: file instanceof File ? file.size : null, type: file instanceof File ? file.type.split(";")[0].slice(0, 40) : null });
  const body = new FormData();
  body.set("file", new File([file as File], check.filename, { type: check.mime }));
  body.set("model", "gpt-4o-mini-transcribe");
  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${c.env.OPENAI_API_KEY}` }, body, signal: AbortSignal.timeout(30_000) });
  } catch (error) { return fail(classifyThrown(error), { container: check.container }); }
  if (!response.ok) {
    const code = await response.json().then((x: unknown) => (x as { error?: { code?: string | null } })?.error?.code ?? null, () => null);
    return fail(classifyProvider(response.status, code), { providerStatus: response.status, providerCode: typeof code === "string" ? code.slice(0, 40) : null, providerRequestId: response.headers.get("x-request-id")?.slice(0, 80) ?? null, container: check.container, size: (file as File).size });
  }
  const result = await response.json() as { text?: string };
  console.log(JSON.stringify({ requestId, route: "voice.transcribe", category: "ok", container: check.container, size: (file as File).size }));
  return c.json({ text: String(result.text || "").slice(0, 500), requestId });
});

// Internal: Supabase Cron (pg_net) runs the leased decision indexer. Dedicated token only; no body fields.
app.post("/internal/indexer/run", async (c) => {
  if (!indexerTokenValid(c.env, c.req.header("Authorization"))) return c.json({ error: "Unauthorized" }, 401);
  const r = await runIndexerWithLease(c.env, "supabase-cron");
  return c.json(r, r.state === "failed" ? 502 : r.state === "busy" ? 409 : 200);
});

// Public, sanitized indexer health: last success, checkpoint and lag. No secrets or raw errors.
app.get("/v1/indexer/status", async (c) => c.json(await indexerHealth(c.env)));

app.post("/v1/voice/speak", auth, async (c) => {
  const payload = await json(c, z.object({ text: z.string().trim().min(1).max(500), locale: z.string().optional() }).strict());
  const locale = payload.locale || "en";
  if (!isLocale(locale)) throw new HttpError(400, "Unsupported locale");
  return c.json({ text: payload.text, locale, capability: localeCapabilities[locale], configured: false, message: "Use the browser speech adapter until a reviewed TTS provider is configured." });
});

export { app };
export default {
  fetch: app.fetch,
  async scheduled(_controller: ScheduledController, env: Env) {
    // No Cloudflare cron is configured for production (Supabase Cron schedules it); if one runs, it takes the same lease.
    try { console.log(JSON.stringify({ job: "decision-indexer", ...(await runIndexerWithLease(env, "worker-cron")) })); } catch { console.error(JSON.stringify({ job: "decision-indexer", error: "failed" })); }
    // The legacy vault transfer indexer runs only when explicitly enabled; it is not part of d8.
    if (env.LEGACY_TRANSFER_INDEXER === "true") { try { await runIndexer(env); } catch (error) { console.error(JSON.stringify({ job: "legacy-indexer", error: error instanceof Error ? error.message : "failed" })); } }
  },
};
