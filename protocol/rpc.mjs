// Read-only TAP-02 RPC interface. No wallet, no signing, no fallback to fabricated results.
import {bytes,hex,unpack} from './netlist.mjs';
const word=x=>BigInt(x).toString(16).padStart(64,'0');
const address=x=>{if(!/^0x[0-9a-fA-F]{40}$/.test(x))throw Error('Invalid address');return x.toLowerCase();};
const dynamic=x=>{const b=bytes(x);return word(b.length)+x.slice(2).padEnd(Math.ceil(b.length/32)*64,'0');};
const readWord=(s,pos)=>{if(pos<0||pos+64>s.length)throw Error('Truncated ABI');return BigInt('0x'+s.slice(pos,pos+64));};
function readDynamic(s,head){const off=readWord(s,head);if(off>BigInt(s.length/2)||off%32n)throw Error('Invalid ABI offset');const i=Number(off)*2;const len=readWord(s,i);if(len>BigInt((s.length-i-64)/2)||len>1000000n)throw Error('Invalid ABI bytes length');return '0x'+s.slice(i+64,i+64+Number(len)*2);}
export function decodeDecisionProof(data) {
  const encoded = hex(bytes(data)).slice(2);
  const [input,prior,next,output] = [0,64,128,192].map(head => readDynamic(encoded,head));
  return {input,prior,next,output};
}
export class TapeRpc{
 constructor(url='https://rpc.xlayer.tech'){if(!/^https:\/\//.test(url)&&!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url))throw Error('HTTPS RPC required');this.url=url;this.id=0;}
 async rpc(method,params=[]){
  const id=++this.id;const response=await fetch(this.url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id,method,params}),signal:AbortSignal.timeout(Number(process.env.NWETA_RPC_TIMEOUT_MS??15000))});
  if(!response.ok)throw Error('RPC HTTP '+response.status);const r=await response.json();if(r.id!==id||r.error||r.result===undefined)throw Error(r.error?.message||'Invalid RPC response');return r.result;
 }
 async pin(){if(BigInt(await this.rpc('eth_chainId'))!==196n)throw Error('Wrong network');return this.rpc('eth_blockNumber');}
 async call(cpu,data,block){const r=await this.rpc('eth_call',[{to:address(cpu),data},block]);if(!/^0x(?:[0-9a-fA-F]{2})*$/.test(r))throw Error('Invalid ABI response');return r.slice(2).toLowerCase();}
 async metadata(cpu,id,block){const x=word(id);const shape=await this.call(cpu,'0x084d60f1'+x,block);if(shape.length!==256)throw Error('Invalid circuitInfo');const [nIn,nOut,nState,gateCount]=[0,64,128,192].map(p=>Number(readWord(shape,p)));const netlist=readDynamic(await this.call(cpu,'0x3fc4be56'+x,block),0);return {nIn,nOut,nState,gateCount,netlist};}
 async run(cpu,id,c,input,prior,block){
  unpack(input,c.nIn);unpack(prior,c.nState);const p=dynamic(prior),i=dynamic(input);
  if(c.nState===0){const out=readDynamic(await this.call(cpu,'0x934d06ea'+word(id)+word(64)+i,block),0);unpack(out,c.nOut);return {output:out,state:'0x'};}
  const r=await this.call(cpu,'0xe8281a1a'+word(id)+word(96)+word(96+p.length/2)+p+i,block);
  const state=readDynamic(r,0),output=readDynamic(r,64);unpack(state,c.nState);unpack(output,c.nOut);return {state,output};
 }
 async verify(cpu,id,expected,input,prior){
  const block=await this.pin();const actual=await this.metadata(cpu,id,block);
  for(const k of ['nIn','nOut','nState','gateCount','netlist'])if(actual[k]!==expected[k])throw Error('Circuit '+k+' differs from reviewed local definition');
  return {...await this.run(cpu,id,actual,input,prior,block),block,processor:address(cpu),circuitId:String(id)};
 }
 async replayDecision(transactionHash,accountAddress){
  if(!/^0x[0-9a-fA-F]{64}$/.test(transactionHash))throw Error('Enter a transaction hash');
  const account=address(accountAddress);
  await this.pin();
  const receipt=await this.rpc('eth_getTransactionReceipt',[transactionHash]);
  if(!receipt||BigInt(receipt.status)!==1n||receipt.to?.toLowerCase()!==account)throw Error('Expected a successful direct policy-account transaction');
  const block=receipt.blockNumber;
  const canonical=async()=> (await this.rpc('eth_getBlockByNumber',[block,false]))?.hash===receipt.blockHash;
  if(!await canonical())throw Error('Receipt block is unavailable or changed');
  const logs=receipt.logs.filter(log=>log.address.toLowerCase()===account);
  const decisions=logs.filter(log=>log.topics[0]==='0x9f29c5028480e7b711bf3ceea4d39ba0cfd6db58c21240fd9605e54f863b43e1');
  if(decisions.length!==1)throw Error('Expected one payment decision');
  const decision=decisions[0];
  const digest=decision.topics[1];
  const resultData=hex(bytes(decision.data)).slice(2);
  const paid=readWord(resultData,64);
  if(resultData.length!==128||paid>1n)throw Error('Invalid payment decision');
  const proofs=logs.filter(log=>log.topics[0]==='0xe8c9ae319300e9c89a3c1ad8dbfdebdc61f2ef74ce63eabbe587fea59e4360cf'&&log.topics[1]===digest);
  if(proofs.length!==5){
   if(proofs.length!==4||readWord(await this.call(account,'0xe21aba64',block),0)!==1n)
    throw Error('Unexpected number of circuit decisions');
  }
  const circuits=await Promise.all(proofs.map(async(proof)=>{
   const descriptor=address('0x'+proof.topics[2].slice(-40));
   await this.call(descriptor,'0xfc735e99',block); // verify() checks the descriptor hash and REF closure.
   const processor=address('0x'+(await this.call(descriptor,'0xce1b1d43',block)).slice(-40));
   const id=String(readWord(await this.call(descriptor,'0x030c9d5c',block),0));
   const netlistFingerprint='0x'+await this.call(descriptor,'0x543862ee',block);
   const metadata=await this.metadata(processor,id,block);
   const vector=decodeDecisionProof(proof.data);
   const replay=await this.run(processor,id,metadata,vector.input,vector.prior,block);
   return {descriptor,processor,circuitId:id,netlistFingerprint,...vector,matches:replay.output===vector.output&&replay.state===vector.next};
  }));
  const terms='0x'+await this.call(account,'0xd5025625',block);
  if(!await canonical())throw Error('Receipt block changed during replay');
  return {transactionHash,account,actor:address('0x'+decision.topics[2].slice(-40)),recipient:address('0x'+decision.topics[3].slice(-40)),block,blockHash:receipt.blockHash,terms,digest,amountBaseUnits:String(readWord(resultData,0)),paid:paid===1n,circuits,allMatch:circuits.every(result=>result.matches),scope:'Block-end RPC replay. Exact intra-block implementation and independent token settlement are separate checks.'};
 }
}
