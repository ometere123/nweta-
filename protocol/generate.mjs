import {originals,alternatives,composite,compositionSpecs} from './catalog.mjs';
import {bytes,evaluate,encodeInputs,pack} from './netlist.mjs';
import {writeFileSync,readFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
const directory=process.argv[2]||'protocol/generated';
const manifest=process.argv[3]?JSON.parse(readFileSync(process.argv[3],'utf8')):null;
const catalog=[...originals(),...alternatives()];
if(manifest){if(manifest.chainId!==196)throw Error('Wrong network manifest');for(const id of Object.keys(compositionSpecs))catalog.push(composite(id,manifest.circuits));}
mkdirSync(directory,{recursive:true});
for(const c of catalog){
 const raw=bytes(c.netlist);let p=0,nand=0,latch=0,refs=0;
 while(p<raw.length){const op=raw[p];if(op===0){nand++;p+=7;}else if(op===1){latch++;p+=4;}else if(op===2){refs++;p+=31+3*raw[p+29];}else throw Error('opcode');}
 if(p!==raw.length)throw Error('truncated netlist');
 const sha256=createHash('sha256').update(raw).digest('hex');
 writeFileSync(directory+'/'+c.id+'.json',JSON.stringify({...c,topLevelNand:nand,topLevelLatch:latch,topLevelRefs:refs,sha256},null,2)+'\n');
 console.log(c.id,c.nIn,c.nOut,c.nState,c.gateCount,'NAND',nand,'LATCH',latch,'REF',refs);
}
