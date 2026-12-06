// LangGraph workflow + hosted Nweta MCP (official MCP TypeScript client). Deterministic graph:
// discover → check → (signer | refuse). An LLM node can be added in front; the policy gate stays.
import {StateGraph, Annotation, START, END} from '@langchain/langgraph';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {MCP_URL, terms, state, intents, signerHandoff} from './common.mjs';

export async function connectNweta() {
  const client = new Client({name: 'nweta-langgraph', version: '1.0.0'});
  await client.connect(new StreamableHTTPClientTransport(new URL(MCP_URL)));
  const call = async (name, args = {}) => { const r = await client.callTool({name, arguments: args}); if (r.isError) throw new Error(r.content[0].text); return JSON.parse(r.content[0].text); };
  return {client, call};
}

export async function runLangGraph(intent) {
  const {client, call} = await connectNweta(); const signed = []; const handoff = signerHandoff(signed);
  const S = Annotation.Root({intent: Annotation(), root: Annotation(), prediction: Annotation(), outcome: Annotation()});
  const graph = new StateGraph(S)
    .addNode('discover', async () => ({root: (await call('list_registered_circuits')).circuits.at(-1)}))
    .addNode('check', async s => ({prediction: await call('check_payment_intent', {actor: 'agent', terms, state, intent: s.intent})}))
    .addNode('signer', async s => ({outcome: {action: 'handed to signer', ...handoff(s.intent)}}))
    .addNode('refuse', async s => ({outcome: {action: 'refused', reasons: s.prediction.reasons}}))
    .addEdge(START, 'discover').addEdge('discover', 'check')
    .addConditionalEdges('check', s => (s.prediction.paid ? 'signer' : 'refuse'), ['signer', 'refuse'])
    .addEdge('signer', END).addEdge('refuse', END)
    .compile();
  try { const out = await graph.invoke({intent}); return {root: out.root.id, prediction: out.prediction, outcome: out.outcome, signed}; }
  finally { await client.close(); }
}

if (import.meta.url === `file://${process.argv[1].replaceAll('\\', '/').replace(/^(?=[A-Za-z]:)/, '/')}`) {
  for (const [name, intent] of Object.entries(intents)) {
    const r = await runLangGraph(intent);
    console.log(`${name}: ${r.outcome.action}${r.outcome.reasons ? ' (' + r.outcome.reasons.join('; ') + ')' : ''} · root circuit ${r.root}`);
  }
}
