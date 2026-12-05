// Pinned template for the 312-NAND modular candidate (flat comparator, 8-bit sum
// blocks invoked directly by the root). The flat flagship manifest is unchanged.
import {createHash} from 'node:crypto';
import {flagshipPrimitives} from './flagship.mjs';
import {arithmeticBlocks,arithmeticWrappers,directSumRoot,localNand} from './hierarchical.mjs';
import {bytes} from './netlist.mjs';

const processor='0x00000000000000000000000000000000000000aa';
const flat=flagshipPrimitives();
const blocks=arithmeticBlocks(8);
const circuits={sumBlock:{...blocks.sumBlock,processor,id:'1'}};
const unused={...blocks.compareBlock,processor,id:'0'};
circuits.sum={...arithmeticWrappers(8,{sumBlock:circuits.sumBlock,compareBlock:unused}).sum,processor,id:'2'};
for(const [index,key] of ['compare','repeat','brake'].entries())circuits[key]={...flat[key],processor,id:String(index+3)};
const root=directSumRoot(8,circuits);
function summarize({id,fields,nIn,nOut,nState,gateCount,netlist,refs}){
  return {id,fields,nIn,nOut,nState,gateCount,localNand:localNand({netlist}),
    netlistSha256:createHash('sha256').update(bytes(netlist)).digest('hex'),...(refs?{refs}:{})};
}
const all=[...Object.values(circuits),root];
console.log(JSON.stringify({
  profile:'exact uint32 micro-USDC, modular sum-limit (8-bit blocks, direct root REF)',
  registrationOrder:['sumBlock','sum','compare','repeat','brake','root'],
  circuits:Object.fromEntries(Object.entries(circuits).map(([key,circuit])=>[key,summarize(circuit)])),
  rootTemplate:{...summarize(root),
    bindings:Object.fromEntries(Object.entries(circuits).map(([key,circuit])=>[key,{processor,id:Number(circuit.id)}])),
    outputBits:['compositeAllowed','brakeAllows'],stateBits:['brakeLatched']},
  publication:{nand:all.reduce((n,c)=>n+localNand(c),0),latch:1,circuits:all.length,maxDirectChildren:8},
},null,2));
