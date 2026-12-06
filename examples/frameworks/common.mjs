// Shared fixtures for the framework integrations. Exact micro-USDC strings; no floats.
export const MCP_URL = process.env.NWETA_MCP_URL ?? 'https://nweta-api.delealufejoel.workers.dev/mcp';
export const PAYOUT = '0x00000000000000000000000000000000000000c1';
export const TASK = '0x' + '11'.repeat(32);
const now = Math.floor(Date.now() / 1000);
// The proposed Stage 3 demonstration terms (docs/WALLET-ALLOCATION.md).
export const terms = {budget: '1000000', cap: '200000', reserve: '100000', approvalThreshold: '100000', allowance: '300000', starts: String(now - 60), ends: String(now + 3 * 86400), taskScope: TASK, agentRecipient: PAYOUT};
export const state = {balance: '500000', spentToday: '0', agentSpent: '0', accepted: true, revoked: false, brakeLatched: false, repeatWithinHour: false, approved: false, now: String(now)};
export const intents = {
  allowed: {recipient: PAYOUT, amount: '30000', task: TASK},
  overCap: {recipient: PAYOUT, amount: '210000', task: TASK},
  wrongRecipient: {recipient: '0x00000000000000000000000000000000000000d1', amount: '30000', task: TASK},
};
/** Stand-in for the agent's own signer. Holds no key: it only records what would be signed. */
export function signerHandoff(log) {
  return intent => { log.push(intent); return {handedToSigner: true, note: 'In production the agent signs execute() locally with its own keystore.'}; };
}
