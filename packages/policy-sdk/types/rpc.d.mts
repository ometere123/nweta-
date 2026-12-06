import type { Address, Circuit, Hex } from "./common.mjs";
export interface DecisionProof { circuit: Address; inputs: Hex; prior: Hex; next: Hex; output: Hex }
/** Decode a DecisionProof event payload. */
export function decodeDecisionProof(data: Hex): DecisionProof;
export interface CircuitMetadata { nIn: number; nOut: number; nState: number; gateCount: number; netlist: Hex }
/** Dependency-free X Layer JSON-RPC client for TapeOut reads and decision replay. https only (or localhost for forks). */
export class TapeRpc {
  constructor(url?: string);
  rpc(method: string, params?: unknown[]): Promise<any>;
  /** Check chain 196 and return the current block (hex) to pin reads to. */
  pin(): Promise<Hex>;
  call(to: Address, data: Hex, block: Hex | string): Promise<Hex>;
  metadata(processor: Address, id: number | bigint, block: Hex | string): Promise<CircuitMetadata>;
  run(processor: Address, id: number | bigint, c: Pick<Circuit, "nIn" | "nOut" | "nState">, input: Hex, prior: Hex, block: Hex | string): Promise<{ output: Hex; state: Hex }>;
  /** Verify a registration against a reviewed local definition, then evaluate it. */
  verify(processor: Address, id: number | bigint, expected: Circuit, input: Hex, prior: Hex): Promise<{ output: Hex; state: Hex; block: Hex; processor: Address; circuitId: string }>;
  /** Replay a payment decision from its receipt against the registered circuits. */
  replayDecision(transactionHash: Hex, account: Address): Promise<Record<string, unknown>>;
}
