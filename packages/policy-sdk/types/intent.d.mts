import type { Address, Hex } from "./common.mjs";
export const EXECUTE_SELECTOR: Hex;
export const NONCE_FOR_SELECTOR: Hex;
export interface ExactIntent { recipient: Address; amount: string; nonce: string; deadline: string; task: Hex }
/** ABI-encode execute((address,uint32,uint64,uint64,bytes32)). */
export function encodeExecute(intent: { recipient: Address; amount: string | bigint; nonce: string | bigint; deadline: string | bigint; task: Hex }): Hex;
/**
 * Prepare an unsigned exact payment for the owner or the named agent and simulate the decision.
 * Agent payments must use the accepted taskScope and the agreement's payout recipient.
 */
export function preparePayment(args: { account: Address; actor: Address; amount: string; recipient?: Address; task?: Hex; validFor?: number; rpcUrl?: string }): Promise<{
  chainId: 196; account: Address; actor: Address; role: "owner" | "agent"; preparedAtBlock: number; intent: ExactIntent;
  transaction: { chainId: 196; from: Address; to: Address; data: Hex; value: "0x0"; gas?: string };
  simulation: { paidIfExecuted: boolean | null; revert: string | null };
  review: string;
}>;
