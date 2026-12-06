// @nweta/tools: framework-neutral pieces shared by the OpenAI Agents SDK and LangGraph integrations.
// The policy gate asks Nweta's MCP server whether an exact intent would be paid under the agreement
// terms; only a "paid" prediction is handed to the agent's OWN signer. Nothing here holds a key.
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';

export const HOSTED_MCP_URL='https://nweta-api.delealufejoel.workers.dev/mcp';

/** Connect to a Nweta MCP server over Streamable HTTP (the hosted server by default). */
export async function connectNweta({url=HOSTED_MCP_URL,name='nweta-tools',version='0.1.0'}={}){
  const client=new Client({name,version});
  await client.connect(new StreamableHTTPClientTransport(new URL(url)));
  const call=async(tool,args={})=>{const r=await client.callTool({name:tool,arguments:args});
    if(r.isError)throw new Error(r.content?.[0]?.text??'Tool error');return JSON.parse(r.content[0].text);};
  return {client,call,close:()=>client.close()};
}

/** Predict the agreement's decision for an exact intent (micro-USDC strings). */
export function checkPaymentIntent(call,{terms,state,intent,actor='agent'}){
  return call('check_payment_intent',{actor,terms,state,intent});
}

/**
 * Wrap the agent's own signer so it is called only for intents the policy predicts as paid.
 * `signer(intent)` is yours: e.g. a viem wallet client built from an encrypted keystore.
 */
export function policyGatedSigner(call,signer,{terms,state,actor='agent'}){
  if(typeof signer!=='function')throw new TypeError('signer must be a function');
  return async intent=>{
    const prediction=await checkPaymentIntent(call,{terms,state,intent,actor});
    if(!prediction.paid)return {handedToSigner:false,prediction};
    return {handedToSigner:true,prediction,result:await signer(intent)};
  };
}

/** A recording stand-in signer for tests and demos. Holds no key and signs nothing. */
export function recordingSigner(log=[]){
  const fn=intent=>{log.push(intent);return {recorded:true,note:'A real agent signs execute() locally with its own keystore.'};};
  fn.log=log;return fn;
}
