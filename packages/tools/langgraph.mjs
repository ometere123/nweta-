// LangGraph integration: a deterministic policy workflow, discover -> check -> (signer | refuse).
// An LLM planning node can be placed in front; the policy gate and signer hand-off stay fixed.
import {StateGraph,Annotation,START,END} from '@langchain/langgraph';

/** Build the policy graph. `call` comes from connectNweta(); `signer` is your own signer function. */
export function buildPolicyGraph({call,signer,terms,state,actor='agent'}){
  const S=Annotation.Root({intent:Annotation(),root:Annotation(),prediction:Annotation(),outcome:Annotation()});
  return new StateGraph(S)
    .addNode('discover',async()=>({root:(await call('list_registered_circuits')).circuits.at(-1)}))
    .addNode('check',async s=>({prediction:await call('check_payment_intent',{actor,terms,state,intent:s.intent})}))
    .addNode('signer',async s=>({outcome:{action:'handed to signer',result:await signer(s.intent)}}))
    .addNode('refuse',async s=>({outcome:{action:'refused',reasons:s.prediction.reasons}}))
    .addEdge(START,'discover').addEdge('discover','check')
    .addConditionalEdges('check',s=>(s.prediction.paid?'signer':'refuse'),['signer','refuse'])
    .addEdge('signer',END).addEdge('refuse',END)
    .compile();
}
