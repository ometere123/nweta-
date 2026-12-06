// Remote MCP (Streamable HTTP, stateless JSON responses). Read-only: no tool signs,
// holds keys, moves funds or reads private user data. Every argument is validated.
import { z } from "zod";
// @ts-ignore: plain ESM shared with the SDK
import { originals, alternatives, compositionSpecs, simulate } from "../../protocol/catalog.mjs";
// @ts-ignore
import { pack } from "../../protocol/netlist.mjs";
import { circuits, evaluateCircuit, PROCESSOR } from "./circuits";
import type { Env } from "./env";

const VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const catalog: any[] = [...originals(), ...alternatives()];
const u32 = z.string().regex(/^(0|[1-9][0-9]{0,9})$/).refine(v => BigInt(v) <= 0xffffffffn, "must fit in uint32");
const addr = z.string().regex(/^0x[0-9a-fA-F]{40}$/);
const h32 = z.string().regex(/^0x[0-9a-fA-F]{64}$/);

const decisionInput = z.object({
  actor: z.enum(["owner", "agent"]),
  terms: z.object({ budget: u32, cap: u32, reserve: u32, approvalThreshold: u32, allowance: u32, starts: u32, ends: u32, taskScope: h32, agentRecipient: addr }).strict(),
  state: z.object({ balance: u32, spentToday: u32, agentSpent: u32, accepted: z.boolean(), revoked: z.boolean(), brakeLatched: z.boolean(), repeatWithinHour: z.boolean(), approved: z.boolean(), now: u32 }).strict(),
  intent: z.object({ recipient: addr, amount: u32, task: h32 }).strict(),
}).strict();

/** Exact mirror of NwetaPolicyAccount.execute's independent check (shared-arithmetic d8). */
export function decide(x: z.infer<typeof decisionInput>) {
  const n = (s: string) => BigInt(s); const t = x.terms, s = x.state, p = x.intent; const amount = n(p.amount);
  const agent = x.actor === "agent";
  if (amount === 0n) return { outcome: "reverts", reason: "amount is zero", paid: false };
  if (agent && (!s.accepted || s.revoked || n(s.now) < n(t.starts) || n(s.now) > n(t.ends)))
    return { outcome: "reverts", reason: "agent has not accepted, is revoked, or is outside the agreement dates", paid: false };
  const budget = n(s.spentToday) + amount <= n(t.budget);
  const reserve = amount + n(t.reserve) <= (n(s.balance) > 0xffffffffn ? 0xffffffffn : n(s.balance));
  const capOk = amount <= n(t.cap);
  const belowThreshold = amount <= n(t.approvalThreshold);
  const delegation = !agent || (p.recipient.toLowerCase() === t.agentRecipient.toLowerCase() && p.task.toLowerCase() === t.taskScope.toLowerCase() && n(s.agentSpent) + amount <= n(t.allowance));
  const violation = !budget || !reserve || !capOk || !delegation;
  const blocked = violation || s.brakeLatched;
  const composed = !blocked && delegation && (!s.repeatWithinHour || s.approved);
  const paid = budget && reserve && (belowThreshold || s.approved) && composed;
  const reasons = [!budget && "daily budget exceeded", !reserve && "would breach the reserve", !capOk && "above the single-payment cap",
    !delegation && "outside the agent's recipient, task or allowance", !violation && s.brakeLatched && "financial brake is latched",
    !blocked && s.repeatWithinHour && !s.approved && "repeat payment within one hour", !belowThreshold && !s.approved && "needs the approver's exact approval"].filter(Boolean);
  return { outcome: paid ? "paid" : "refused (recorded on-chain, nonce consumed)", paid, brakeAfter: blocked, checks: { budget, reserve, capOk, belowThreshold, delegation, violation, composed }, reasons };
}

const tools = [
  { name: "list_policies", description: "List Nweta's 28 logical policy designs (C01–C16, A01–A08, R01–R04) with fields and gate counts. Designs are not all registered on mainnet.", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "list_registered_circuits", description: "List the six circuits registered on X Layer mainnet (IDs 38–43) on the TapeOut processor.", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "simulate_policy", description: "Simulate one primitive (C01–C16, A01–A08) locally with integer inputs. Not payment authorization.", inputSchema: { type: "object", properties: { id: { type: "string" }, values: { type: "object", additionalProperties: { type: "string" } }, state: { type: "string" } }, required: ["id", "values"], additionalProperties: false } },
  { name: "evaluate_registered_circuit", description: "Read-only eth_call of a registered circuit (38–43) on X Layer mainnet after verifying its identity. Moves no money.", inputSchema: { type: "object", properties: { id: { type: "string", enum: ["38", "39", "40", "41", "42", "43"] }, inputs: { type: "string", description: "0x-hex packed inputs, least-significant bit first" }, state: { type: "string" } }, required: ["id", "inputs"], additionalProperties: false } },
  { name: "check_payment_intent", description: "Predict how a Nweta agreement account would decide a payment intent, mirroring the contract's exact micro-USDC checks. Returns paid / refused / reverts with reasons. Does not sign or submit.", inputSchema: { type: "object", properties: { actor: { type: "string", enum: ["owner", "agent"] }, terms: { type: "object" }, state: { type: "object" }, intent: { type: "object" } }, required: ["actor", "terms", "state", "intent"], additionalProperties: false } },
  { name: "inspect_agreement", description: "Inspect an official Nweta agreement account by address.", inputSchema: { type: "object", properties: { address: { type: "string" } }, required: ["address"], additionalProperties: false } },
];

async function call(env: Env, name: string, args: unknown) {
  switch (name) {
    case "list_policies":
      z.object({}).strict().parse(args);
      return { primitives: catalog.map(({ id, name, fields, nState, gateCount }) => ({ id, name, fields, nState, gateCount })), compositions: Object.keys(compositionSpecs), registeredOnMainnet: "see list_registered_circuits" };
    case "list_registered_circuits":
      z.object({}).strict().parse(args);
      return { chainId: 196, processor: PROCESSOR, circuits: circuits.map(({ id, name, nIn, nOut, nState, gateCount, netlistKeccak256 }) => ({ id, name, nIn, nOut, nState, gateCount, netlistKeccak256 })) };
    case "simulate_policy": {
      const a = z.object({ id: z.string().max(8), values: z.record(z.string().max(12), z.string().regex(/^(0|[1-9][0-9]{0,19})$/)), state: z.string().regex(/^0x[0-9a-fA-F]{0,16}$/).optional() }).strict().parse(args);
      const c = catalog.find(x => x.id === a.id); if (!c) throw Error("Unknown primitive; use list_policies");
      return { ...simulate(c, a.values, a.state ?? pack(Array(c.nState).fill(0))), source: "local simulation only" };
    }
    case "evaluate_registered_circuit": {
      const a = z.object({ id: z.enum(["38", "39", "40", "41", "42", "43"]), inputs: z.string().max(80), state: z.string().max(8).optional() }).strict().parse(args);
      return evaluateCircuit(env, a.id, a.inputs, a.state);
    }
    case "check_payment_intent":
      return { kind: "policy prediction (from the terms and state you supplied; not authenticated account state, not a payment, not on-chain authorization)", ...decide(decisionInput.parse(args)), note: "Prediction from the contract's own rules. Only the deployed account's execute() decides; nothing was signed or sent." };
    case "inspect_agreement":
      z.object({ address: addr }).strict().parse(args);
      return { official: false, message: "No official Nweta agreement account is deployed on X Layer yet (Stage 3 awaits owner approval). Addresses are only treated as Nweta accounts once their deployment is recorded in the mainnet manifest." };
  }
  throw Error("Unknown tool");
}

export async function handleMcp(env: Env, raw: string, requested?: string): Promise<{ status: number; body?: unknown }> {
  if (raw.length > 32_000) return { status: 413, body: { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Request too large" } } };
  let req: any; try { req = JSON.parse(raw) } catch { return { status: 400, body: { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } } } }
  if (Array.isArray(req) || req?.jsonrpc !== "2.0" || typeof req.method !== "string") return { status: 400, body: { jsonrpc: "2.0", id: req?.id ?? null, error: { code: -32600, message: "Invalid request" } } };
  if (req.id === undefined) return { status: 202 };
  const ok = (result: unknown) => ({ status: 200, body: { jsonrpc: "2.0", id: req.id, result } });
  switch (req.method) {
    case "initialize": {
      const v = req.params?.protocolVersion; return ok({ protocolVersion: VERSIONS.includes(v) ? v : VERSIONS[0], capabilities: { tools: { listChanged: false } }, serverInfo: { name: "nweta-mcp", version: "0.2.0" }, instructions: "Read-only Nweta policy tools. Nothing here signs or moves funds; payments are executed only by an agent's own signer against its agreement account." });
    }
    case "ping": return ok({});
    case "tools/list": return ok({ tools });
    case "tools/call":
      try { return ok({ content: [{ type: "text", text: JSON.stringify(await call(env, String(req.params?.name), req.params?.arguments ?? {}), (_, v) => typeof v === "bigint" ? v.toString() : v) }] }) }
      catch (e) { return ok({ isError: true, content: [{ type: "text", text: e instanceof z.ZodError ? "Invalid arguments: " + e.issues.map(i => `${i.path.join(".")} ${i.message}`).join("; ") : e instanceof Error ? e.message : "Tool failed" }] }) }
  }
  void requested;
  return { status: 200, body: { jsonrpc: "2.0", id: req.id, error: { code: -32601, message: "Method not found" } } };
}
