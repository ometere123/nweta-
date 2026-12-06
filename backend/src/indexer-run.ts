// Leased, authenticated execution of the d8 decision indexer. Supabase Cron (pg_cron + pg_net) POSTs
// to /internal/indexer/run every five minutes with a dedicated indexing-only bearer token. The run
// reuses runDecisionIndexer unchanged (12 confirmations, deployment-block start, bounded ranges,
// atomic commit_decision_range writes) and holds a database lease so runs never overlap.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createPublicClient, http } from "viem";
import { OFFICIAL_ACCOUNTS } from "./decisions";
import { runDecisionIndexer, type DecisionIndexerResult } from "./decision-indexer";
import type { Env } from "./env";

const LEASE = "d8-decision-indexer";
const LEASE_SECONDS = 240; // longer than one bounded run, shorter than the five-minute schedule

/** Constant-time check of the dedicated indexing token. Refuses when no token is configured. */
export function indexerTokenValid(env: Env, header: string | undefined): boolean {
  const want = env.INDEXER_RUN_TOKEN ?? "";
  if (!/^[0-9a-f]{64}$/.test(want)) return false;
  const given = (header ?? "").replace(/^Bearer /, "");
  if (given.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

function service(env: Env): SupabaseClient | null {
  return env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY
    ? createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
}

/** Errors are reduced to a short category; RPC URLs, keys and stack traces never leave the Worker. */
function sanitize(e: unknown): string {
  const m = e instanceof Error ? e.message : "failed";
  if (/wrong chain/i.test(m)) return "rpc-wrong-chain";
  if (/receipt unavailable/i.test(m)) return "deployment-receipt-unavailable";
  if (/checkpoint|commit|roll back/i.test(m)) return "database-write-failed";
  if (/fetch|timeout|network|rpc|HTTP request/i.test(m)) return "rpc-unavailable";
  return "indexer-failed";
}

export type LeasedRun = { state: DecisionIndexerResult["state"] | "busy" | "failed"; reason?: string; accounts?: { account: string; committed?: number; nextBlock?: string; finalizedBlock?: string; caughtUp?: boolean; rolledBack?: boolean }[] };

export async function runIndexerWithLease(env: Env, source: string, deps: { run?: typeof runDecisionIndexer; db?: SupabaseClient | null } = {}): Promise<LeasedRun> {
  const db = deps.db === undefined ? service(env) : deps.db;
  if (!db) return { state: "skipped", reason: "Database is not configured" };
  const holder = crypto.randomUUID();
  const lease = await db.rpc("acquire_indexer_lease", { p_name: LEASE, p_holder: holder, p_ttl_seconds: LEASE_SECONDS });
  if (lease.error) throw Error("Cannot acquire indexer lease");
  if (lease.data !== true) return { state: "busy", reason: "Another indexing run holds the lease" };
  try {
    const r = await (deps.run ?? runDecisionIndexer)(env);
    const accounts = (r.accounts ?? []).map((a) => {
      const x = a as { account: string; committed?: number; next?: string; finalized?: string; caughtUp?: boolean; rolledBack?: boolean };
      return { account: x.account, committed: x.committed, nextBlock: x.next, finalizedBlock: x.finalized, caughtUp: x.caughtUp, rolledBack: x.rolledBack };
    });
    await db.rpc("record_indexer_run", { p_name: LEASE, p_ok: r.state !== "skipped", p_state: r.state, p_error: r.reason ?? null, p_source: source });
    return { state: r.state, reason: r.reason, accounts };
  } catch (e) {
    const reason = sanitize(e);
    await db.rpc("record_indexer_run", { p_name: LEASE, p_ok: false, p_state: "failed", p_error: reason, p_source: source });
    return { state: "failed", reason };
  } finally {
    await db.rpc("release_indexer_lease", { p_name: LEASE, p_holder: holder });
  }
}

/** Public, sanitized indexer health: last runs, checkpoint and lag in blocks. */
export async function indexerHealth(env: Env) {
  const db = service(env);
  if (!db || !OFFICIAL_ACCOUNTS.length) return { state: "unavailable" as const };
  const [status, checkpoints] = await Promise.all([
    db.from("indexer_status").select("last_attempt_at,last_success_at,last_state,last_error,last_source,runs,failures").eq("name", LEASE).maybeSingle(),
    db.from("decision_checkpoints").select("account,block_number,updated_at").eq("chain_id", Number(env.CHAIN_ID || 196)),
  ]);
  let head: bigint | null = null;
  try { head = await createPublicClient({ transport: http(env.XLAYER_RPC_URL, { timeout: 8000 }) }).getBlockNumber(); } catch { head = null; }
  const confirmations = BigInt(env.INDEXER_CONFIRMATIONS || 12);
  const accounts = OFFICIAL_ACCOUNTS.map((o) => {
    const cp = (checkpoints.data ?? []).find((c) => c.account === o.address.toLowerCase());
    const block = cp ? BigInt(cp.block_number) : null;
    return { account: o.address, checkpointBlock: block === null ? null : String(block), checkpointUpdatedAt: cp?.updated_at ?? null,
      headBlock: head === null ? null : String(head),
      lagBlocks: head === null || block === null ? null : String(head - block),
      lagBeyondConfirmations: head === null || block === null ? null : String(head - confirmations > block ? head - confirmations - block : 0n) };
  });
  const s = status.data;
  const stale = !s?.last_success_at || Date.now() - Date.parse(s.last_success_at) > 15 * 60 * 1000;
  return { state: !s ? "never-run" : stale ? "stale" : "healthy", schedule: "supabase-cron */5", confirmations: Number(confirmations),
    lastAttemptAt: s?.last_attempt_at ?? null, lastSuccessAt: s?.last_success_at ?? null, lastState: s?.last_state ?? null,
    lastError: s?.last_error ?? null, lastSource: s?.last_source ?? null, runs: s?.runs ?? 0, failures: s?.failures ?? 0, accounts };
}
