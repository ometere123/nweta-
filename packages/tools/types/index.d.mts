export const HOSTED_MCP_URL: string;
export type Micro = string;
export interface Terms { budget: Micro; cap: Micro; reserve: Micro; approvalThreshold: Micro; allowance: Micro; starts: string; ends: string; taskScope: `0x${string}`; agentRecipient: `0x${string}` }
export interface AgreementSnapshot { balance: Micro; spentToday: Micro; agentSpent: Micro; accepted: boolean; revoked: boolean; brakeLatched: boolean; repeatWithinHour: boolean; approved: boolean; now: string }
export interface Intent { recipient: `0x${string}`; amount: Micro; task: `0x${string}` }
export interface Prediction { paid: boolean; reasons: string[]; [k: string]: unknown }
export type Call = (tool: string, args?: Record<string, unknown>) => Promise<any>;
export function connectNweta(options?: { url?: string; name?: string; version?: string }): Promise<{ client: unknown; call: Call; close(): Promise<void> }>;
export function checkPaymentIntent(call: Call, args: { terms: Terms; state: AgreementSnapshot; intent: Intent; actor?: "agent" | "owner" }): Promise<Prediction>;
export type Signer = (intent: Intent) => unknown | Promise<unknown>;
export function policyGatedSigner(call: Call, signer: Signer, args: { terms: Terms; state: AgreementSnapshot; actor?: "agent" | "owner" }): (intent: Intent) => Promise<{ handedToSigner: boolean; prediction: Prediction; result?: unknown }>;
export function recordingSigner(log?: Intent[]): Signer & { log: Intent[] };
