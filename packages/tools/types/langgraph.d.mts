import type { AgreementSnapshot, Call, Signer, Terms } from "./index.mjs";
/** Compiled LangGraph: invoke({ intent }) -> { root, prediction, outcome }. */
export function buildPolicyGraph(options: { call: Call; signer: Signer; terms: Terms; state: AgreementSnapshot; actor?: "agent" | "owner" }): any;
