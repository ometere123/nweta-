import test from 'node:test';
import assert from 'node:assert/strict';
import {originals,alternatives,reference,composite,compositionSpecs} from './catalog.mjs';
import {encodeInputs,evaluate,pack,unpack} from './netlist.mjs';
const catalog=[...originals(),...alternatives()];
let seed=0x12345678;
function rand(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return BigInt(seed)&((1n<<BigInt(n))-1n);}
function values(c,k){return Object.fromEntries(c.fields.map(([name,n])=>[name,k===0?0n:k===1?(1n<<BigInt(n))-1n:k===2?1n:rand(n)]));}
for(const c of catalog)test(c.id+' '+c.name,()=>{
 const bits=c.nIn+c.nState;
 const runs=bits<=12?2**bits:256;
 for(let k=0;k<runs;k++){
  const v=bits<=12?Object.fromEntries(c.fields.map(([key,n],i)=>[key,(BigInt(k)>>BigInt(c.fields.slice(0,i).reduce((a,f)=>a+f[1],0)))&((1n<<BigInt(n))-1n)])):values(c,k);
  const st=Array.from({length:c.nState},(_,i)=>bits<=12?(k>>(c.nIn+i))&1:Number(rand(1)));
  const expected=reference(c.id,v,st), actual=evaluate(c,encodeInputs(c.fields,v),pack(st));
  assert.equal(actual.output,pack(expected.out),'output '+k);assert.equal(actual.state,pack(expected.state),'state '+k);
 }
});
test('overflow and boundary cases',()=>{
 const c=catalog.find(c=>c.id==='C03');
 for(const [spent,amount,limit,want] of [[4294967295,1,4294967295,0],[50,50,100,1],[50,51,100,0],[0,0,0,1]])assert.equal(evaluate(c,encodeInputs(c.fields,{spent,amount,limit})).output,pack([want]));
});
test('alternatives have distinct netlists',()=>{
 const c=id=>catalog.find(x=>x.id===id);
 assert.notEqual(c('C03').netlist,c('A01').netlist);
 assert.notEqual(c('C08').netlist,c('A04').netlist);
 assert.equal(new Set(catalog.map(x=>x.netlist)).size,24);
});
for(const id of Object.keys(compositionSpecs))test(id+' REF composition and exact state layout',()=>{
 const targets=Object.fromEntries(catalog.map((c,i)=>[c.id,{...c,id:String(i+1),processor:'0x00000000000000000000000000000000000000aa'}]));
 const c=composite(id,targets);
 const resolve=(addr,id)=>Object.values(targets).find(c=>c.processor===addr&&c.id===id);
 for(let k=0;k<32;k++){
  const v=values(c,k),st=Array.from({length:c.nState},()=>Number(rand(1)));let off=0;
  const results=compositionSpecs[id].map(key=>{const child=targets[key];const r=reference(key,Object.fromEntries(child.fields.map(([f])=>[f,v[key+'.'+f]])),st.slice(off,off+child.nState));off+=child.nState;return r;});
  const pass=results.every((r,i)=>compositionSpecs[id][i]==='C15'?r.out[32]:r.out[0]);
  const actual=evaluate(c,encodeInputs(c.fields,v),pack(st),resolve);
  assert.equal(actual.output,pack(id==='R04'?[pass,...results[3].out.slice(0,32)]:[pass]));
  assert.equal(actual.state,pack(results.flatMap(r=>r.state)));
 }
});
test('malformed input and record rejected',()=>{
 const c=catalog[0];assert.throws(()=>evaluate(c,'0xff'));assert.throws(()=>evaluate({...c,netlist:'0x00'},'0x03'));assert.throws(()=>evaluate({...c,netlist:'0xff'},'0x03'));
 assert.throws(()=>encodeInputs(c.fields,{authenticated:2,within_limits:1,guardian_required:0,guardian_approved:0}));
});
