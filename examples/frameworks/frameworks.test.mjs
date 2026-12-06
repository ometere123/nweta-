// Deterministic framework integration tests (scripted model / deterministic graph) against the
// real hosted MCP server. Not live model-driven demonstrations; no paid inference.
import test from 'node:test';
import assert from 'node:assert/strict';
import {runOpenAIAgent} from './openai-agents.mjs';
import {runLangGraph, connectNweta} from './langgraph.mjs';
import {intents} from './common.mjs';

test('official MCP client: initialize, discover tools, validate arguments', async () => {
  const {client, call} = await connectNweta();
  try {
    assert.equal(client.getServerVersion().name, 'nweta-mcp');
    assert.ok(client.getServerCapabilities().tools);
    const names = (await client.listTools()).tools.map(t => t.name);
    for (const n of ['list_policies', 'evaluate_registered_circuit', 'check_payment_intent']) assert.ok(names.includes(n));
    await assert.rejects(call('list_policies', {sign: true}), /Invalid arguments/);
    const live = await call('evaluate_registered_circuit', {id: '39', inputs: '0x01', state: '0x00'});
    assert.deepEqual([live.output, live.nextState], ['0x00', '0x01']);
  } finally { await client.close(); }
});

test('OpenAI Agents SDK: permitted intent reaches the signer once', async () => {
  const r = await runOpenAIAgent(intents.allowed);
  assert.equal(r.signed.length, 1); assert.match(r.finalOutput, /handed to my signer/);
});
test('OpenAI Agents SDK: over-cap and wrong-recipient intents never reach the signer', async () => {
  for (const i of [intents.overCap, intents.wrongRecipient]) {
    const r = await runOpenAIAgent(i);
    assert.equal(r.signed.length, 0); assert.match(r.finalOutput, /Refused by the agreement/);
  }
});
test('LangGraph: routes by the policy prediction', async () => {
  const ok = await runLangGraph(intents.allowed);
  assert.equal(ok.root, '43'); assert.equal(ok.outcome.action, 'handed to signer'); assert.equal(ok.signed.length, 1);
  const no = await runLangGraph(intents.overCap);
  assert.equal(no.outcome.action, 'refused'); assert.equal(no.signed.length, 0);
  assert.ok(no.prediction.brakeAfter);
});
