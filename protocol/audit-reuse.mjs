// Read-only exact-byte inventory on the processor attested by PolicyCircuit.
import {createHash} from 'node:crypto';
import {TapeRpc} from './rpc.mjs';
import {flagshipPrimitives,flagshipRoot} from './flagship.mjs';
import {bytes,encodeInputs,evaluate} from './netlist.mjs';

const cpu='0x57f319cf056f72f48cf1dbb670f2a3db007aa355';
const factory='0x1f09daefa827f02cbb40967cc91b259763760761';
const beacon='0xf70d1ed4f62cf3780157b0b421b7e2f45bd0991c';
const impl='0x977f217887e085d298cb3819cdad5a0ee35f29b2';
const word=value=>BigInt(value).toString(16).padStart(64,'0');
const sha=value=>createHash('sha256').update(bytes(value)).digest('hex');
const rpc=new TapeRpc();
const block=await rpc.pin();
const blockHash=(await rpc.rpc('eth_getBlockByNumber',[block,false])).hash;
if(BigInt('0x'+await rpc.call(factory,'0x5f5a364f'+word(cpu),block))!==1n)
  throw Error('OrderGuard is missing from the factory');
if('0x'+(await rpc.call(beacon,'0x5c60da1b',block)).slice(-40)!==impl)throw Error('OrderGuard implementation changed');
const count=Number(BigInt('0x'+await rpc.call(cpu,'0x61b8ce8c',block)));
if(!Number.isSafeInteger(count)||count<1||count>5000)throw Error('Unexpected inventory size');
const primitives=flagshipPrimitives();
const rows=[];
const holes=[];
for(let id=0;id<count;id++){
  try{rows.push({id,...await rpc.metadata(cpu,id,block)});}
  catch(error){
    if(!/execution reverted.*no circuit/i.test(error.message))throw error;
    holes.push(id);
  }
}
const matches={};
for(const [key,expected] of Object.entries(primitives)){
  matches[key]=[];
  for(const row of rows){
    if(!Object.keys(row).filter(key=>key!=='id').every(key=>row[key]===expected[key]))continue;
    const input=encodeInputs(expected.fields,Object.fromEntries(expected.fields.map(([name])=>[name,0])));
    const state=expected.nState?'0x00':'0x';
    const expectedVector=evaluate(expected,input,state);
    const actual=await rpc.run(cpu,row.id,row,input,state,block);
    if(actual.output!==expectedVector.output||actual.state!==expectedVector.state)throw Error('Matching bytes had unexpected execution');
    const owner='0x'+(await rpc.call(cpu,'0x6352211e'+word(row.id),block)).slice(-40);
    matches[key].push({id:row.id,owner,netlistSha256:sha(row.netlist)});
  }
}
const allUnique=Object.values(matches).every(items=>items.length===1);
let roots=[];
if(allUnique){
  const expected=flagshipRoot(Object.fromEntries(Object.entries(primitives).map(([key,circuit])=>[
    key,{...circuit,id:String(matches[key][0].id),processor:cpu},
  ])));
  roots=rows.filter(row=>row.netlist===expected.netlist&&row.nIn===expected.nIn&&row.nOut===expected.nOut&&
    row.nState===expected.nState&&row.gateCount===expected.gateCount).map(row=>({id:row.id,netlistSha256:sha(row.netlist)}));
}
if((await rpc.rpc('eth_getBlockByNumber',[block,false])).hash!==blockHash)throw Error('Inventory block changed');
console.log(JSON.stringify({chainId:196,block:Number(BigInt(block)),blockHash,processor:cpu,implementation:impl,
  factoryProcessorCount:Number(BigInt('0x'+await rpc.call(factory,'0xa94da8a7',block))),
  inventoried:rows.length,holes,matches,roots,
  scope:'Only OrderGuard is attested by the release descriptor. Other processors require a separate security review.',
},null,2));
