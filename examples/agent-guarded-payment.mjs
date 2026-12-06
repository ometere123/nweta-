// A headless agent that asks Nweta before it pays. No model key, no private key, no funds.
// Run: node examples/agent-guarded-payment.mjs [mcp-url]
// The agent may only hand an intent to its own signer when the agreement allows it.
const url = process.argv[2] ?? 'https://nweta-api.delealufejoel.workers.dev/mcp';
let id = 0;
async function mcp(method, params) {
  const r = await fetch(url, {method: 'POST', headers: {'Content-Type': 'application/json', Accept: 'application/json, text/event-stream'}, body: JSON.stringify({jsonrpc: '2.0', id: ++id, method, params})});
  const body = await r.json(); if (body.error) throw Error(body.error.message);
  return body.result;
}
const tool = async (name, args = {}) => { const r = await mcp('tools/call', {name, arguments: args}); if (r.isError) throw Error(r.content[0].text); return JSON.parse(r.content[0].text); };

const payout = '0x00000000000000000000000000000000000000c1', task = '0x' + '11'.repeat(32);
const now = Math.floor(Date.now() / 1000);
// The demonstration terms proposed in docs/WALLET-ALLOCATION.md, in exact micro-USDC.
const terms = {budget: '1000000', cap: '200000', reserve: '100000', approvalThreshold: '100000', allowance: '300000', starts: String(now - 60), ends: String(now + 3 * 86400), taskScope: task, agentRecipient: payout};
const state = {balance: '500000', spentToday: '0', agentSpent: '0', accepted: true, revoked: false, brakeLatched: false, repeatWithinHour: false, approved: false, now: String(now)};

await mcp('initialize', {protocolVersion: '2025-06-18', capabilities: {}, clientInfo: {name: 'nweta-example-agent', version: '1'}});
const registered = await tool('list_registered_circuits');
console.log(`Policy root on mainnet: circuit ${registered.circuits.at(-1).id} (${registered.circuits.at(-1).name})`);
console.log('Agreement account:', (await tool('inspect_agreement', {address: payout})).message);

for (const [label, intent] of [
  ['Pay the agreed recipient 0.03 USDC', {recipient: payout, amount: '30000', task}],
  ['Pay 0.21 USDC (above the 0.20 cap)', {recipient: payout, amount: '210000', task}],
  ['Pay a different recipient 0.03 USDC', {recipient: '0x00000000000000000000000000000000000000d1', amount: '30000', task}],
]) {
  const d = await tool('check_payment_intent', {actor: 'agent', terms, state, intent});
  console.log(`\n${label}\n  -> ${d.outcome}${d.reasons.length ? ': ' + d.reasons.join('; ') : ''}`);
  console.log(d.paid ? '  Hand this intent to the agent\'s own signer for execute().' : '  Do not sign. The account would refuse' + (d.brakeAfter ? ' and latch the brake.' : '.'));
}
