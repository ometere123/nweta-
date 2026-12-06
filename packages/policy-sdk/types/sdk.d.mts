import type { Address, Hex } from "./common.mjs";
export type { Address, Hex, Circuit, Evaluation, Field } from "./common.mjs";
export { originals, alternatives, composite } from "./catalog.mjs";
export { encodeInputs, evaluate } from "./netlist.mjs";
export { numericProfiles, encodeExactAmount } from "./numeric-profiles.mjs";

/** Minimal ABI for a TapeOut policy descriptor (run(input, prior) -> (next, output)). */
export const descriptorAbi: readonly unknown[];
/** ABI of the d8 NwetaPolicyAccount. */
export const accountAbi: readonly unknown[];
/** Decimal USDC string ("0.03") to exact micro-USDC bigint. Throws on more than 6 decimals or overflow. */
export function amountUnits(amount: string): bigint;
/** Gas limit with headroom, capped below the block gas limit. */
export function gasWithHeadroom(estimate: bigint, blockLimit: bigint): bigint;

/** The exact payment intent signed into execute(intent). */
export interface PaymentIntent { recipient: Address; amount: bigint; nonce: bigint; deadline: bigint; task: Hex }
export interface PreparedPayment { intent: PaymentIntent; simulation: unknown; actor: Address; account: Address; preparedAt: bigint; paidIfExecuted: boolean }

/**
 * Scoped signer integration with viem clients. `walletClient` is the actor's own signer
 * (an agent keystore, a browser wallet, a Privy wallet); the SDK never holds a key.
 */
export class Nweta {
  constructor(options: { publicClient: any; walletClient?: any; chainId?: 196 });
  network(): Promise<void>;
  /** Re-run a recorded descriptor evaluation at a block and compare outputs exactly. */
  verifyDecision(args: { descriptor: Address; input: Hex; prior: Hex; next: Hex; output: Hex; blockNumber?: bigint }): Promise<{ matches: boolean; next: Hex; output: Hex; blockNumber?: bigint }>;
  /** Prepare and simulate an exact payment for `actor` at one pinned block. */
  prepare(args: { account: Address; recipient: Address; amount: string; task: Hex; actor: Address; validFor?: number }): Promise<PreparedPayment>;
  /** Submit only after `confirm` approves; re-simulates and refuses if the decision changed. */
  submit(prepared: PreparedPayment, options: { confirm: (prepared: PreparedPayment) => boolean | Promise<boolean> }): Promise<Hex>;
}
