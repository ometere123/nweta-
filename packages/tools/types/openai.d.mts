import type { AgreementSnapshot, Intent, Signer, Terms } from "./index.mjs";
export const POLICY_INSTRUCTIONS: string;
/** MCPServerStreamableHttp for the hosted (or given) Nweta MCP server. Call connect()/close(). */
export function nwetaMcpServer(options?: { url?: string }): any;
export function handToSignerTool(signer: Signer): any;
export function createPolicyAgent(options: { mcp: any; signer: Signer; model?: any; name?: string; instructions?: string }): any;
/** Deterministic scripted model (not a live model) for tests and offline demos. */
export class ScriptedPolicyModel {
  constructor(options: { terms: Terms; state: AgreementSnapshot; intent: Intent; actor?: "agent" | "owner" });
  getResponse(request: any): Promise<any>;
  getStreamedResponse(): AsyncGenerator<never>;
}
