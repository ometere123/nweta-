// Run: node examples/langgraph-workflow.mjs
import {connectNweta,recordingSigner} from '@nweta/tools';
import {buildPolicyGraph} from '@nweta/tools/langgraph';
import {terms,state,intents} from './fixtures.mjs';

const {call,close}=await connectNweta();
try{
  for(const [name,intent] of Object.entries(intents)){
    const signer=recordingSigner();
    const out=await buildPolicyGraph({call,signer,terms,state}).invoke({intent});
    console.log(`${name}: ${out.outcome.action}${out.outcome.reasons?' ('+out.outcome.reasons.join('; ')+')':''} · root circuit ${out.root.id} · signer calls ${signer.log.length}`);
  }
}finally{await close();}
