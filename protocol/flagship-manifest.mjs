import {createHash} from 'node:crypto';
import {flagshipPrimitives,flagshipRoot} from './flagship.mjs';
import {bytes} from './netlist.mjs';

const entries=Object.entries(flagshipPrimitives());
const templateProcessor='0x00000000000000000000000000000000000000aa';
const root=flagshipRoot(Object.fromEntries(entries.map(([key,circuit],index)=>[
  key,{...circuit,processor:templateProcessor,id:String(index+1)},
])));
function summarize({id,fields,nIn,nOut,nState,gateCount,netlist}){
  return {id,fields,nIn,nOut,nState,gateCount,netlistSha256:createHash('sha256').update(bytes(netlist)).digest('hex')};
}
console.log(JSON.stringify({
  profile:'exact uint32 micro-USDC',
  primitives:Object.fromEntries(entries.map(([key,circuit])=>[key,summarize(circuit)])),
  rootTemplate:{
    ...summarize(root),
    refs:root.refs,
    bindings:Object.fromEntries(entries.map(([key],index)=>[key,{processor:templateProcessor,id:index+1}])),
    outputBits:['compositeAllowed','brakeAllows'],
    stateBits:['brakeLatched'],
  },
  publication:{nand:632,latch:1,circuits:5},
},null,2));
