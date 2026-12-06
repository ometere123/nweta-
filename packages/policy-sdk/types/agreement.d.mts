import type { Address, Hex } from "./common.mjs";
export const ACCEPT_SELECTOR: Hex;
export const REVOKE_SELECTOR: Hex;
export interface AgreementState {
  account: Address; block: number; owner: Address; agent: Address; approver: Address; asset: Address;
  terms: Hex; taskScope: Hex; agentRecipient: Address;
  config: { budget: string; cap: string; reserve: string; approvalThreshold: string; allowance: string; starts: string; ends: string };
  accepted: boolean; revoked: boolean; closed: boolean; modularSum: boolean;
  agentSpent: string; spentToday: string; agentNonce: string;
  agentBrake: "latched" | "released"; ownerBrake: "latched" | "released"; note: string;
}
/** Read an agreement's public state at one pinned block (chain 196 only). */
export function inspectAgreement(account: Address, options?: { rpcUrl?: string }): Promise<AgreementState>;
/** Unsigned accept(terms) for the named agent's own signer. */
export function acceptTransaction(state: AgreementState, agentAddress: Address): {
  chainId: 196; from: Address; to: Address; data: Hex; value: "0x0";
  reviews: { task: Hex; recipient: Address; allowanceMicroUsdc: string; starts: string; ends: string };
};
/** Headless acceptance with the agent's own viem wallet client; asks `confirm` before writing. */
export function acceptAgreement(clients: { publicClient: any; walletClient: any }, account: Address, options: { confirm: (review: { account: Address; agent: Address; terms: Hex }) => boolean | Promise<boolean> }): Promise<Hex>;
