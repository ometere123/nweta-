// OpenAI Agents SDK integration: the hosted Nweta MCP server as an agent tool source, plus a
// hand_to_signer tool that only forwards intents to the agent's own signer.
import {Agent,MCPServerStreamableHttp,tool,Usage} from '@openai/agents';
import {z} from 'zod';
import {HOSTED_MCP_URL} from './index.mjs';

export const POLICY_INSTRUCTIONS='Before any payment, call check_payment_intent with the agreement terms. Only call hand_to_signer when the prediction is paid. Never sign otherwise.';

export function nwetaMcpServer({url=HOSTED_MCP_URL}={}){return new MCPServerStreamableHttp({url,name:'nweta'});}

/** A tool that passes a permitted intent to `signer` (your own signer function). */
export function handToSignerTool(signer){
  return tool({name:'hand_to_signer',description:'Pass a permitted payment intent to the agent\'s own local signer.',
    parameters:z.object({recipient:z.string(),amount:z.string(),task:z.string()}),
    execute:async i=>JSON.stringify(await signer(i))});
}

/** Build a policy-gated agent. Pass `model` (a model name or Model instance). */
export function createPolicyAgent({mcp,signer,model,name='Nweta purchasing agent',instructions=POLICY_INSTRUCTIONS}){
  return new Agent({name,instructions,mcpServers:[mcp],tools:[handToSignerTool(signer)],...(model?{model}:{})});
}

/**
 * Deterministic model for tests and offline demos: calls check_payment_intent, then hand_to_signer
 * only if the prediction is paid. Labelled deterministic: it is not a live model.
 */
export class ScriptedPolicyModel{
  constructor({terms,state,intent,actor='agent'}){this.terms=terms;this.state=state;this.intent=intent;this.actor=actor;}
  async getResponse(request){
    const items=Array.isArray(request.input)?request.input:[];
    const results=items.filter(i=>i.type==='function_call_result');
    const msg=text=>({usage:new Usage(),output:[{type:'message',role:'assistant',status:'completed',content:[{type:'output_text',text}]}]});
    const call=(name,args)=>({usage:new Usage(),output:[{type:'function_call',callId:'call_'+name+results.length,name,arguments:JSON.stringify(args),status:'completed'}]});
    if(results.length===0)return call('check_payment_intent',{actor:this.actor,terms:this.terms,state:this.state,intent:this.intent});
    const out=results[0].output;const text=typeof out==='string'?out:Array.isArray(out)?out.map(p=>p.text??'').join(''):out?.text??JSON.stringify(out);
    const prediction=JSON.parse(text);
    if(prediction.paid&&results.length===1)return call('hand_to_signer',{recipient:this.intent.recipient,amount:this.intent.amount,task:this.intent.task});
    return msg(prediction.paid?'Permitted by the agreement; handed to my signer.':`Refused by the agreement: ${prediction.reasons.join('; ')}. I will not sign.`);
  }
  async *getStreamedResponse(){throw new Error('Streaming not used');}
}
