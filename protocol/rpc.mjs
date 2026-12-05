// Read-only TAP-02 RPC interface. No wallet, no signing, no fallback to fabricated results.
import {bytes,hex,unpack} from './netlist.mjs';
const word=x=>BigInt(x).toString(16).padStart(64,'0');
const address=x=>{if(!/^0x[0-9a-fA-F]{40}$/.test(x))throw Error('Invalid address');return x.toLowerCase();};
const dynamic=x=>{const b=bytes(x);return word(b.length)+x.slice(2).padEnd(Math.ceil(b.length/32)*64,'0');};
const readWord=(s,pos)=>{if(pos<0||pos+64>s.length)throw Error('Truncated ABI');return BigInt('0x'+s.slice(pos,pos+64));};
function readDynamic(s,head){const off=readWord(s,head);if(off>BigInt(s.length/2)||off%32n)throw Error('Invalid ABI offset');const i=Number(off)*2;const len=readWord(s,i);if(len>BigInt((s.length-i-64)/2)||len>1000000n)throw Error('Invalid ABI bytes length');return '0x'+s.slice(i+64,i+64+Number(len)*2);}
export class TapeRpc{
 constructor(url='https://rpc.xlayer.tech'){if(!/^https:\/\//.test(url)&&!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url))throw Error('HTTPS RPC required');this.url=url;this.id=0;}
 async rpc(method,params=[]){
  const id=++this.id;const response=await fetch(this.url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id,method,params}),signal:AbortSignal.timeout(15000)});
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
}
