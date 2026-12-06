// Exact payment-intent preparation for a d8 agreement account, dependency-free over JSON-RPC.
// Produces an UNSIGNED execute(intent) transaction for the actor's own signer and a simulation of
// the on-chain decision at one pinned block. Never signs and never holds a key.
import {inspectAgreement} from './agreement.mjs';
import {amountUnits} from './sdk.mjs';

export const EXECUTE_SELECTOR='0x77427b49',NONCE_FOR_SELECTOR='0x976ec92b';
const isAddr=a=>/^0x[0-9a-fA-F]{40}$/.test(a??'');
const pad=(v)=>BigInt(v).toString(16).padStart(64,'0');
const addrWord=a=>a.slice(2).toLowerCase().padStart(64,'0');

async function rpc(url,method,params){
  const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(20000)});
  const j=await r.json();if(j.error)throw Object.assign(Error(j.error.message),{data:j.error.data});return j.result;
}

/** ABI-encode execute((address recipient,uint32 amount,uint64 nonce,uint64 deadline,bytes32 task)). */
export function encodeExecute({recipient,amount,nonce,deadline,task}){
  if(!isAddr(recipient))throw Error('Recipient must be a 0x address');
  if(!/^0x[0-9a-fA-F]{64}$/.test(task))throw Error('Task must be a 32-byte hash');
  const a=BigInt(amount),n=BigInt(nonce),d=BigInt(deadline);
  if(a<=0n||a>0xffffffffn)throw Error('Amount must fit uint32 micro-USDC');
  if(n<0n||n>0xffffffffffffffffn||d<=0n||d>0xffffffffffffffffn)throw Error('Nonce or deadline out of range');
  return EXECUTE_SELECTOR+addrWord(recipient)+pad(a)+pad(n)+pad(d)+task.slice(2).toLowerCase();
}

/**
 * Prepare one exact protected payment for `actor` (the owner or the named agent).
 * amount is decimal USDC ("0.03"); task defaults to the agreement's accepted taskScope, which
 * agent payments must use exactly. Returns the unsigned transaction and the simulated decision.
 */
export async function preparePayment({account,actor,recipient,amount,task,validFor=300,rpcUrl='https://rpc.xlayer.tech'}){
  if(!isAddr(account)||!isAddr(actor))throw Error('Account and actor must be 0x addresses');
  if(!Number.isInteger(validFor)||validFor<30||validFor>86400)throw Error('validFor must be 30-86400 seconds');
  if(BigInt(await rpc(rpcUrl,'eth_chainId',[]))!==196n)throw Error('X Layer mainnet (196) or its fork only');
  const state=await inspectAgreement(account,{rpcUrl});
  const isAgent=actor.toLowerCase()===state.agent.toLowerCase(),isOwner=actor.toLowerCase()===state.owner.toLowerCase();
  if(!isAgent&&!isOwner)throw Error('The actor is neither the agreement owner nor its agent');
  const scope=task??state.taskScope;
  if(isAgent&&scope.toLowerCase()!==state.taskScope.toLowerCase())throw Error('Agent payments must use the accepted taskScope exactly');
  if(isAgent&&recipient&&recipient.toLowerCase()!==state.agentRecipient.toLowerCase())throw Error('Agent payments may only go to the agreement payout recipient');
  const to=recipient??(isAgent?state.agentRecipient:undefined);
  if(!isAddr(to))throw Error('Recipient required');
  const blockTag='0x'+state.block.toString(16);
  const block=await rpc(rpcUrl,'eth_getBlockByNumber',[blockTag,false]);
  const nonce=BigInt(await rpc(rpcUrl,'eth_call',[{to:account,data:NONCE_FOR_SELECTOR+addrWord(actor)},blockTag]));
  const intent={recipient:to,amount:String(amountUnits(String(amount))),nonce:String(nonce),deadline:String(BigInt(block.timestamp)+BigInt(validFor)),task:scope};
  const data=encodeExecute(intent);
  let paidIfExecuted=null,revert=null,gas=null;
  try{paidIfExecuted=BigInt(await rpc(rpcUrl,'eth_call',[{from:actor,to:account,data},blockTag]))===1n;
    gas=String(BigInt(await rpc(rpcUrl,'eth_estimateGas',[{from:actor,to:account,data},blockTag])));}
  catch(e){revert=e.message;}
  return {chainId:196,account,actor,role:isAgent?'agent':'owner',preparedAtBlock:state.block,intent,
    transaction:{chainId:196,from:actor,to:account,data,value:'0x0',...(gas?{gas}:{})},
    simulation:{paidIfExecuted,revert},
    review:'Review recipient, exact micro-USDC amount, task and deadline. Sign only with the actor\'s own signer; nothing here signs or sends.'};
}
