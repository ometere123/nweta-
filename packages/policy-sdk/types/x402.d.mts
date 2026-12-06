import type { Address, Hex } from "./common.mjs";
/** Nweta's own receipt scheme over x402 status codes. Not a standard facilitator scheme. */
export const scheme: "nweta-receipt";
export const network: "eip155:196";
export const asset: Address;
export interface Offer { resource: { url: string }; accepted: { network: string; asset: string; amount: string; [k: string]: unknown }; amount: bigint; [k: string]: unknown }
/** Fetch a 402 challenge and check resource, recipient and a maximum price before anything is paid. */
export function discoverOffer(args: { resource: string; allowedResources: string[]; recipient: Address; maxAmount: string; fetcher?: typeof fetch }): Promise<Offer>;
/** Prepare the agreement payment for an offer within the agent's scope (uses the accepted taskScope). */
export function preparePurchase(sdk: unknown, scope: Record<string, unknown>, offer: Offer): Promise<unknown>;
export function attributionMessage(input: { account: string; url: string; recipient: string; amount: string; challenge: string; transaction: string }): string;
/** Redeem a settled purchase with a signed receipt attribution. Never pays again. */
export function redeemPurchase(args: { offer: Offer; transaction: Hex; allowedResources: string[]; account: Address; signAttribution: (message: string) => Promise<Hex>; fetcher?: typeof fetch }): Promise<Response>;
export function receiptSeller(options: Record<string, unknown>): (request: Request) => Promise<Response>;
export function verifiedPurchase(rpc: unknown, options: { confirmations: number; requireFinalized?: boolean }): (...args: unknown[]) => Promise<unknown>;
