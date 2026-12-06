import type { Address, Hex } from "./common.mjs";
export const PROCESSOR: Address;
export const USDC: Address;
export interface Registration { name: string; nIn: number; nOut: number; nState: number; gateCount: number; netlistKeccak: Hex }
/** The six d8 circuits registered on X Layer mainnet (38-43), pinned by shape and netlist hash. */
export const REGISTERED: Readonly<Record<38 | 39 | 40 | 41 | 42 | 43, Registration>>;
export function listRegistered(): { chainId: 196; processor: Address; usdc: Address; circuits: (Registration & { id: number })[] };
/** Read-only mainnet evaluation; refuses if the on-chain identity differs from the pin. */
export function evaluateRegistered(id: number | string, inputs: Hex, state?: Hex, options?: { rpcUrl?: string }): Promise<{
  circuitId: number; name: string; block: number; processor: Address; inputs: Hex; prior: Hex; output: Hex; nextState: Hex; source: string;
}>;
