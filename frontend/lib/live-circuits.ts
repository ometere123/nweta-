import type { Field } from "./circuit-io";

// The six d8 circuits registered on X Layer mainnet (verified by the stage verifiers).
// Evaluation is a read-only eth_call through the Nweta API; it moves no funds.
export const apiUrl = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");

export type LiveCircuit = {
  id: string; name: string; summary: string; fields: readonly Field[]; outputs: readonly string[]; state: readonly string[];
  children: readonly string[]; defaults: Record<string, number>; hints: Record<string, string>;
};

const money = "micro-USDC";
export const liveCircuits: readonly LiveCircuit[] = [
  { id: "38", name: "Duplicate Guard", summary: "Blocks a payment that was already seen unless it was explicitly cleared.",
    fields: [["seen", 1], ["cleared", 1]], outputs: ["allowed"], state: [], children: [], defaults: { seen: 1, cleared: 0 }, hints: {} },
  { id: "39", name: "Financial Brake", summary: "Persistent LATCH: one violation stops spending until the owner resets it.",
    fields: [["violation", 1], ["reset", 1]], outputs: ["allowed"], state: ["latched"], children: [], defaults: { violation: 1, reset: 0 }, hints: {} },
  { id: "40", name: "Sum-limit block", summary: "One 8-bit slice of exact addition and limit comparison, with carry in and out.",
    fields: [["a", 8], ["y", 8], ["z", 8], ["c", 1], ["q", 1]], outputs: ["carry", "withinLimit"], state: [], children: [],
    defaults: { a: 90, y: 10, z: 100, c: 0, q: 1 }, hints: { a: "used slice", y: "amount slice", z: "limit slice", c: "carry in", q: "within limit so far" } },
  { id: "41", name: "Sum-limit wrapper", summary: "Checks used + amount ≤ limit over 32 bits by invoking circuit 40 four times through native REF.",
    fields: [["used", 32], ["amount", 32], ["limit", 32]], outputs: ["withinLimit"], state: [], children: ["40", "40", "40", "40"],
    defaults: { used: 900000, amount: 100000, limit: 1000000 }, hints: { used: money, amount: money, limit: money } },
  { id: "42", name: "Comparator", summary: "Exact 32-bit comparison used for the agreement's start and end times.",
    fields: [["amount", 32], ["limit", 32]], outputs: ["atMostLimit"], state: [], children: [], defaults: { amount: 5, limit: 9 }, hints: {} },
  { id: "43", name: "Agreement root", summary: "One decision from the brake, four sum blocks, two time comparisons and the duplicate guard.",
    fields: [["used", 32], ["amount", 32], ["allowance", 32], ["delegated", 1], ["now", 32], ["starts", 32], ["ends", 32], ["seen", 1], ["cleared", 1], ["violation", 1], ["reset", 1]],
    outputs: ["paymentAllowed", "brakeAllows"], state: ["brakeLatched"], children: ["39", "40", "40", "40", "40", "42", "42", "38"],
    defaults: { used: 900000, amount: 100000, allowance: 1000000, delegated: 1, now: 20, starts: 20, ends: 30, seen: 0, cleared: 0, violation: 0, reset: 0 },
    hints: { used: money, amount: money, allowance: money, now: "time", starts: "agreement start", ends: "agreement end" } },
];

export type Evaluation = { circuitId: string; block: string; inputs: string; output: string; state?: string; nextState?: string; source: string };

export async function evaluateLive(id: string, inputs: string, state?: string, signal?: AbortSignal): Promise<Evaluation> {
  if (!apiUrl) throw new Error("The Nweta API is not configured for this deployment.");
  const response = await fetch(`${apiUrl}/v1/circuits/${id}/evaluate`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(state ? { inputs, state } : { inputs }), signal,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `Evaluation failed (${response.status})`);
  return body as Evaluation;
}
