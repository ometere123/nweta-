// Dependency-injected SDK: works with viem publicClient/walletClient, no embedded private key.
import {encodeInputs,evaluate,hex,bytes} from './netlist.mjs';
import {originals,alternatives,composite} from './catalog.mjs';
export {originals,alternatives,composite,encodeInputs,evaluate};
export {numericProfiles,encodeExactAmount} from './numeric-profiles.mjs';
export {inspectAgreement,acceptTransaction} from './agreement.mjs';
export const descriptorAbi=[
 {type:'function',name:'verify',stateMutability:'view',inputs:[],outputs:[]},
 {type:'function',name:'run',stateMutability:'view',inputs:[{name:'input',type:'bytes'},{name:'state',type:'bytes'}],outputs:[{name:'next',type:'bytes'},{name:'out',type:'bytes'}]}
];
const intent={type:'tuple',name:'p',components:[{name:'recipient',type:'address'},{name:'amount',type:'uint32'},{name:'nonce',type:'uint64'},{name:'deadline',type:'uint64'},{name:'task',type:'bytes32'}]};
export const accountAbi=[
 {type:'function',name:'nonce',stateMutability:'view',inputs:[],outputs:[{type:'uint64'}]},
 {type:'function',name:'nonceFor',stateMutability:'view',inputs:[{type:'address',name:'actor'}],outputs:[{type:'uint64'}]},
 {type:'function',name:'terms',stateMutability:'view',inputs:[],outputs:[{type:'bytes32'}]},
 {type:'function',name:'accept',stateMutability:'nonpayable',inputs:[{type:'bytes32',name:'expected'}],outputs:[]},
 {type:'function',name:'approve',stateMutability:'nonpayable',inputs:[intent,{type:'address',name:'actor'}],outputs:[]},
 {type:'function',name:'execute',stateMutability:'nonpayable',inputs:[intent],outputs:[{type:'bool',name:'paid'}]},
 {type:'function',name:'revoke',stateMutability:'nonpayable',inputs:[],outputs:[]},
 {type:'event',name:'DecisionProof',anonymous:false,inputs:[{type:'bytes32',name:'digest',indexed:true},{type:'address',name:'circuit',indexed:true},...['inputs','prior','next','output'].map(name=>({type:'bytes',name,indexed:false}))]},
 {type:'event',name:'PaymentDecision',anonymous:false,inputs:[{type:'bytes32',name:'digest',indexed:true},{type:'address',name:'actor',indexed:true},{type:'address',name:'recipient',indexed:true},{type:'uint32',name:'amount',indexed:false},{type:'bool',name:'paid',indexed:false}]}
];
export function amountUnits(s){
 if(typeof s!=='string'||!/^(0|[1-9]\d*)(\.\d{1,6})?$/.test(s))throw Error('Use exact decimal string, at most six decimals');
 const [a,b='']=s.split('.');const n=BigInt(a)*1000000n+BigInt(b.padEnd(6,'0'));if(n>4294967295n||n===0n)throw Error('Out of range');return Number(n);
}
export function gasWithHeadroom(estimate,blockLimit){
 if(typeof estimate!=='bigint'||estimate<=0n||typeof blockLimit!=='bigint')throw Error('Gas estimate unavailable');
 const gas=(estimate*120n+99n)/100n;
 if(gas>blockLimit)throw Error('Gas estimate exceeds the current block limit');
 return gas;
}
export class Nweta{
 constructor({publicClient,walletClient,chainId=196}){if(chainId!==196)throw Error('X Layer mainnet or its fork only');this.public=publicClient;this.wallet=walletClient;this.chainId=chainId;}
 async network(){if(await this.public.getChainId()!==this.chainId)throw Error('Wrong network');}
 async verifyDecision({descriptor,input,prior,next,output,blockNumber}){
  await this.network();
  const [n,o]=await this.public.readContract({address:descriptor,abi:descriptorAbi,functionName:'run',args:[input,prior],blockNumber});
  return {matches:n.toLowerCase()===next.toLowerCase()&&o.toLowerCase()===output.toLowerCase(),next:n,output:o,blockNumber};
 }
 async prepare({account,recipient,amount,task,actor,validFor=300}){
  await this.network();if(!Number.isInteger(validFor)||validFor<1||validFor>86400)throw Error('Invalid expiry');
  const block=await this.public.getBlock();
  const nonce=await this.public.readContract({address:account,abi:accountAbi,functionName:'nonceFor',args:[actor],blockNumber:block.number});
  const p={recipient,amount:amountUnits(amount),nonce,deadline:block.timestamp+BigInt(validFor),task};
  const simulation=await this.public.simulateContract({address:account,abi:accountAbi,functionName:'execute',args:[p],account:actor});
  return {intent:p,simulation,actor,account,preparedAt:block.number,paidIfExecuted:simulation.result};
 }
 /** Agent acceptance of the exact deployed terms, from the agent's own wallet client. */
 async accept(account,{confirm}){
  await this.network();if(!this.wallet)throw Error('Agent wallet client required');
  const [agent]=await this.wallet.getAddresses();
  const terms=await this.public.readContract({address:account,abi:accountAbi,functionName:'terms'});
  const sim=await this.public.simulateContract({address:account,abi:accountAbi,functionName:'accept',args:[terms],account:agent});
  if(typeof confirm!=='function'||!await confirm({account,agent,terms}))throw Error('Not approved');
  return this.wallet.writeContract(sim.request);
 }
 // Caller must explicitly approve. Re-simulate instead of accepting a stale request.
 async submit(prepared,{confirm}){
  if(typeof confirm!=='function'||!await confirm(prepared))throw Error('Not approved');
  await this.network();if(!this.wallet||await this.wallet.getChainId()!==196)throw Error('Wrong wallet network');
  const fresh=await this.public.simulateContract({address:prepared.account,abi:accountAbi,functionName:'execute',args:[prepared.intent],account:prepared.actor});
  if(fresh.result!==prepared.paidIfExecuted)throw Error('Decision changed; review again');
  const [estimate,block]=await Promise.all([this.public.estimateContractGas(fresh.request),this.public.getBlock()]);
  return this.wallet.writeContract({...fresh.request,gas:gasWithHeadroom(estimate,block.gasLimit)});
 }
}
