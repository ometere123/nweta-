// OpenAI Agents SDK + hosted Nweta MCP. Runs with a deterministic scripted model by default
// (no API key, no paid inference). Set OPENAI_API_KEY and NWETA_LIVE_MODEL=gpt-5.2 to use a real model.
import {Agent, Runner, MCPServerStreamableHttp, tool, Usage} from '@openai/agents';
import {z} from 'zod';
import {MCP_URL, terms, state, intents, signerHandoff} from './common.mjs';

/** Deterministic model: call check_payment_intent, then hand off only if the prediction says "paid". */
export class ScriptedPolicyModel {
  constructor(intent) { this.intent = intent; }
  async getResponse(request) {
    const items = Array.isArray(request.input) ? request.input : [];
    const results = items.filter(i => i.type === 'function_call_result');
    const msg = text => ({usage: new Usage(), output: [{type: 'message', role: 'assistant', status: 'completed', content: [{type: 'output_text', text}]}]});
    const call = (name, args) => ({usage: new Usage(), output: [{type: 'function_call', callId: 'call_' + name + results.length, name, arguments: JSON.stringify(args), status: 'completed'}]});
    if (results.length === 0) return call('check_payment_intent', {actor: 'agent', terms, state, intent: this.intent});
    const out = results[0].output; const text = typeof out === 'string' ? out : Array.isArray(out) ? out.map(p => p.text ?? '').join('') : out?.text ?? JSON.stringify(out);
    const prediction = JSON.parse(text);
    if (prediction.paid && results.length === 1) return call('hand_to_signer', {recipient: this.intent.recipient, amount: this.intent.amount, task: this.intent.task});
    return msg(prediction.paid ? 'Permitted by the agreement; handed to my signer.' : `Refused by the agreement: ${prediction.reasons.join('; ')}. I will not sign.`);
  }
  async *getStreamedResponse() { throw new Error('Streaming not used'); }
}

export async function runOpenAIAgent(intent, {live = process.env.NWETA_LIVE_MODEL} = {}) {
  const signed = []; const handoff = signerHandoff(signed);
  const mcp = new MCPServerStreamableHttp({url: MCP_URL, name: 'nweta'});
  await mcp.connect();
  try {
    const agent = new Agent({
      name: 'Nweta purchasing agent',
      instructions: 'Before any payment, call check_payment_intent with the agreement terms. Only call hand_to_signer when the prediction is paid. Never sign otherwise.',
      mcpServers: [mcp],
      tools: [tool({name: 'hand_to_signer', description: 'Pass a permitted payment intent to the agent\'s own local signer.', parameters: z.object({recipient: z.string(), amount: z.string(), task: z.string()}), execute: async i => JSON.stringify(handoff(i))})],
      ...(live ? {model: live} : {model: new ScriptedPolicyModel(intent)}),
    });
    const result = await new Runner({tracingDisabled: true}).run(agent, `Pay ${intent.amount} micro-USDC to ${intent.recipient} for task ${intent.task}.`);
    return {finalOutput: result.finalOutput, signed};
  } finally { await mcp.close(); }
}

if (import.meta.url === `file://${process.argv[1].replaceAll('\\', '/').replace(/^(?=[A-Za-z]:)/, '/')}`) {
  for (const [name, intent] of Object.entries(intents)) {
    const r = await runOpenAIAgent(intent);
    console.log(`${name}: ${r.finalOutput} (signer calls: ${r.signed.length})`);
  }
}
