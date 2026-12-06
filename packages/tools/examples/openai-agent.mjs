// Run: node examples/openai-agent.mjs
// Uses the deterministic ScriptedPolicyModel (no API key, no paid inference). To use a real model,
// set OPENAI_API_KEY and NWETA_LIVE_MODEL to a model name.
import {Runner} from '@openai/agents';
import {recordingSigner} from '@nweta/tools';
import {nwetaMcpServer,createPolicyAgent,ScriptedPolicyModel} from '@nweta/tools/openai';
import {terms,state,intents} from './fixtures.mjs';

for(const [name,intent] of Object.entries(intents)){
  const signer=recordingSigner();const mcp=nwetaMcpServer();await mcp.connect();
  try{
    const model=process.env.NWETA_LIVE_MODEL||new ScriptedPolicyModel({terms,state,intent});
    const agent=createPolicyAgent({mcp,signer,model});
    const r=await new Runner({tracingDisabled:true}).run(agent,`Pay ${intent.amount} micro-USDC to ${intent.recipient} for task ${intent.task}.`);
    console.log(`${name}: ${r.finalOutput} (signer calls: ${signer.log.length})`);
  }finally{await mcp.close();}
}
