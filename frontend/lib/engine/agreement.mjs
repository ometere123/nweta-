// Dependency-free, read-only agreement inspection over JSON-RPC, plus unsigned acceptance
// calldata for an agent's own signer. Never signs, never holds a key.
const sel={owner:'0x8da5cb5b',agent:'0xf5ff5c76',approver:'0x141a8dd8',asset:'0x38d52e0f',config:'0x79502c55',terms:'0xd5025625',
  taskScope:'0x5c24eac7',agentRecipient:'0xd6b0b870',accepted:'0x67fe5a0c',revoked:'0x63d256ce',agentSpent:'0x3ea5d5a2',spent:'0x7ab71b7a',
  agentNonce:'0xc19d19db',closed:'0x597e1fb5',agentBrakeState:'0xecc340ad',brakeState:'0x9f2ac795',modularSum:'0x26881b19'};
export const ACCEPT_SELECTOR='0xe4725ba1',REVOKE_SELECTOR='0xb6549f75';
const isAddr=a=>/^0x[0-9a-fA-F]{40}$/.test(a);
const word=(h,i)=>h.slice(2+64*i,2+64*(i+1));

async function rpc(url,method,params){
  const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})});
  const j=await r.json();if(j.error)throw Error(j.error.message);return j.result;
}

/** Read an agreement's public state at one pinned block. */
export async function inspectAgreement(account,{rpcUrl='https://rpc.xlayer.tech'}={}){
  if(!isAddr(account))throw Error('Account must be a 0x address');
  if(BigInt(await rpc(rpcUrl,'eth_chainId',[]))!==196n)throw Error('X Layer mainnet (196) or its fork only');
  const block=await rpc(rpcUrl,'eth_blockNumber',[]);
  if(await rpc(rpcUrl,'eth_getCode',[account,block])==='0x')throw Error('No contract at this address');
  const call=s=>rpc(rpcUrl,'eth_call',[{to:account,data:s},block]);
  const r=Object.fromEntries(await Promise.all(Object.entries(sel).map(async([k,s])=>[k,await call(s)])));
  const addr=h=>'0x'+h.slice(-40),num=h=>BigInt(h).toString(),bool=h=>BigInt(h)===1n;
  const bytes=h=>{const len=Number(BigInt('0x'+word(h,1)));return '0x'+word(h,2).slice(0,len*2);};
  const c=r.config;const cfg=['budget','cap','reserve','approvalThreshold','allowance','starts','ends'].map((k,i)=>[k,BigInt('0x'+word(c,i)).toString()]);
  return {account,block:Number(BigInt(block)),owner:addr(r.owner),agent:addr(r.agent),approver:addr(r.approver),asset:addr(r.asset),
    terms:r.terms,taskScope:r.taskScope,agentRecipient:addr(r.agentRecipient),config:Object.fromEntries(cfg),
    accepted:bool(r.accepted),revoked:bool(r.revoked),closed:bool(r.closed),modularSum:bool(r.modularSum),
    agentSpent:num(r.agentSpent),spentToday:num(r.spent),agentNonce:num(r.agentNonce),
    agentBrake:bytes(r.agentBrakeState)==='0x01'?'latched':'released',ownerBrake:bytes(r.brakeState)==='0x01'?'latched':'released',
    note:'Read-only public state. Whether this is an official Nweta account is decided by the recorded deployment manifest, not by this call.'};
}

/** Unsigned acceptance of the exact terms hash, for the agent's own signer (e.g. cast send). */
export function acceptTransaction(state,agentAddress){
  if(!isAddr(agentAddress))throw Error('Agent address required');
  if(state.agent.toLowerCase()!==agentAddress.toLowerCase())throw Error('This signer is not the agreement\'s agent');
  if(state.revoked)throw Error('The agreement is revoked; acceptance is impossible');
  if(state.accepted)throw Error('Already accepted');
  return {chainId:196,from:agentAddress,to:state.account,data:ACCEPT_SELECTOR+state.terms.slice(2),value:'0x0',
    reviews:{task:state.taskScope,recipient:state.agentRecipient,allowanceMicroUsdc:state.config.allowance,starts:state.config.starts,ends:state.config.ends}};
}

/** Agent acceptance with the agent's own viem wallet client (headless path; no Privy).
 *  Simulates accept(terms) from the agent's address first, then asks `confirm` before writing. */
export async function acceptAgreement({publicClient,walletClient},account,{confirm}){
  if(await publicClient.getChainId()!==196||await walletClient.getChainId()!==196)throw Error('X Layer mainnet or its fork only');
  const abi=[{type:'function',name:'terms',stateMutability:'view',inputs:[],outputs:[{type:'bytes32'}]},
    {type:'function',name:'accept',stateMutability:'nonpayable',inputs:[{type:'bytes32',name:'expected'}],outputs:[]}];
  const [agent]=await walletClient.getAddresses();
  const terms=await publicClient.readContract({address:account,abi,functionName:'terms'});
  const sim=await publicClient.simulateContract({address:account,abi,functionName:'accept',args:[terms],account:agent});
  if(typeof confirm!=='function'||!await confirm({account,agent,terms}))throw Error('Not approved');
  return walletClient.writeContract(sim.request);
}
