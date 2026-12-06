// Deterministic integration tests (scripted model / deterministic graph) against the real hosted
// Nweta MCP server. Not live model-driven demonstrations; no paid inference.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner} from '@openai/agents';
import {connectNweta,policyGatedSigner,recordingSigner} from '@nweta/tools';
import {nwetaMcpServer,createPolicyAgent,ScriptedPolicyModel} from '@nweta/tools/openai';
import {buildPolicyGraph} from '@nweta/tools/langgraph';
import {terms,state,intents} from '../examples/fixtures.mjs';

async function openai(intent){
  const signer=recordingSigner();const mcp=nwetaMcpServer();await mcp.connect();
  try{const agent=createPolicyAgent({mcp,signer,model:new ScriptedPolicyModel({terms,state,intent})});
    const r=await new Runner({tracingDisabled:true}).run(agent,`Pay ${intent.amount} micro-USDC to ${intent.recipient}.`);
    return {finalOutput:r.finalOutput,calls:signer.log.length};}
  finally{await mcp.close();}
}

test('MCP client: initialize, discover tools, strict arguments, live registered circuit',async()=>{
  const {client,call,close}=await connectNweta();
  try{
    const names=(await client.listTools()).tools.map(t=>t.name);
    for(const n of ['list_policies','list_registered_circuits','evaluate_registered_circuit','check_payment_intent'])assert.ok(names.includes(n),n);
    await assert.rejects(call('list_policies',{sign:true}),/Invalid arguments/);
    const live=await call('evaluate_registered_circuit',{id:'39',inputs:'0x01',state:'0x00'});
    assert.deepEqual([live.output,live.nextState],['0x00','0x01']);
  }finally{await close();}
});
test('OpenAI Agents SDK: a permitted intent reaches the signer exactly once',async()=>{
  const r=await openai(intents.allowed);assert.equal(r.calls,1);assert.match(r.finalOutput,/handed to my signer/);
});
test('OpenAI Agents SDK: over-cap and wrong-recipient intents never reach the signer',async()=>{
  for(const i of [intents.overCap,intents.wrongRecipient]){const r=await openai(i);assert.equal(r.calls,0);assert.match(r.finalOutput,/Refused/);}
});
test('LangGraph: discover the root, then sign only permitted intents',async()=>{
  const {call,close}=await connectNweta();
  try{
    for(const [k,i] of Object.entries(intents)){const signer=recordingSigner();
      const out=await buildPolicyGraph({call,signer,terms,state}).invoke({intent:i});
      assert.equal(String(out.root.id),'43');assert.equal(signer.log.length,k==='allowed'?1:0);}
  }finally{await close();}
});
test('policyGatedSigner refuses before calling the signer',async()=>{
  const {call,close}=await connectNweta();
  try{const signer=recordingSigner();const gated=policyGatedSigner(call,signer,{terms,state});
    assert.equal((await gated(intents.overCap)).handedToSigner,false);assert.equal(signer.log.length,0);
    assert.equal((await gated(intents.allowed)).handedToSigner,true);assert.equal(signer.log.length,1);}
  finally{await close();}
});
