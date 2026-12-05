import assert from 'node:assert/strict';
import test from 'node:test';
import {certify} from './bdd.mjs';
import {flagshipPrimitives,flagshipRoot} from './flagship.mjs';
import {directSumRoot,hierarchicalGraph,localNand} from './hierarchical.mjs';
import {encodeInputs,evaluate} from './netlist.mjs';

function hybridGraph(width,direct){
  const processor='0x00000000000000000000000000000000000000aa';
  const base=hierarchicalGraph(width).circuits;
  const flat=flagshipPrimitives();
  const circuits={sumBlock:base.sumBlock,sum:base.sum,compare:{...flat.compare,processor,id:'20'},repeat:base.repeat,brake:base.brake};
  circuits.root={...(direct?directSumRoot(width,circuits):flagshipRoot(circuits)),processor,id:'21'};
  const index=new Map(Object.values(circuits).map(c=>[c.id,c]));
  return {circuits,resolve:(cpu,id)=>cpu===processor?index.get(id):undefined};
}

for(const [width,direct,inventory,flattened] of [[16,false,421,807],[8,false,309,815],[4,false,253,831],[16,true,424,805],[8,true,312,813]]){
  test(`hybrid width ${width}${direct?' direct':''} matches the accepted flat root`,()=>{
    const {circuits,resolve}=hybridGraph(width,direct);
    const accepted=flagshipGraph();
    assert.equal(Object.values(circuits).reduce((n,c)=>n+localNand(c),0),inventory);
    assert.equal(circuits.root.gateCount,flattened);
    assert.ok(certify(circuits.sum,32,true,resolve)>0);
    assert.ok(certify(circuits.compare,32,false,resolve)>0);
    if(direct)assert.ok(circuits.root.refs.length<=8);
    let seed=0x5eed1234^width;
    const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return BigInt(seed>>>0);};
    const bit=()=>random()&1n;
    const max=0xffffffffn;
    const cases=[
      {used:max,amount:1n,allowance:max},{used:max,amount:0n,allowance:max},{used:0n,amount:0n,allowance:0n},
      {used:0x7fffffffn,amount:0x80000000n,allowance:max},{used:0x80000000n,amount:0x80000000n,allowance:max},
      {used:0xffffn,amount:1n,allowance:0x10000n},{used:0xffn,amount:1n,allowance:0xffn},
      ...Array.from({length:1500},()=>({used:random(),amount:random(),allowance:random()})),
      ...Array.from({length:500},()=>{const used=random()>>1n,amount=random()>>1n,d=random()&3n;return {used,amount,allowance:used+amount+d-1n<0n?0n:used+amount+d-1n};}),
    ];
    for(const values of cases){
      const full={...values,delegated:bit(),now:random(),starts:random(),ends:random(),seen:bit(),cleared:bit(),violation:bit(),reset:bit()};
      if(random()&1n){full.starts=full.now-(random()&3n)<0n?0n:full.now-(random()&3n);full.ends=full.now+(random()&3n)>max?max:full.now+(random()&3n);}
      const input=encodeInputs(circuits.root.fields,full);
      for(const prior of ['0x00','0x01'])
        assert.deepEqual(evaluate(circuits.root,input,prior,resolve),evaluate(accepted.circuits.root,input,prior,accepted.resolve));
    }
  });
}

function flagshipGraph(){
  const processor='0x00000000000000000000000000000000000000bb';
  const p=flagshipPrimitives();
  const circuits=Object.fromEntries(['compare','sum','repeat','brake'].map((key,i)=>[key,{...p[key],processor,id:String(i+1)}]));
  circuits.root={...flagshipRoot(circuits),processor,id:'9'};
  const index=new Map(Object.values(circuits).map(c=>[c.id,c]));
  return {circuits,resolve:(cpu,id)=>cpu===processor?index.get(id):undefined};
}

for(const [width,inventory,flattened] of [[8,196,841],[16,348,825],[4,120,873]]){
  test(`nested REF width ${width} preserves all 32-bit arithmetic inputs`,()=>{
    const {circuits,resolve}=hierarchicalGraph(width);
    assert.equal(Object.values(circuits).length,7);
    assert.equal(Object.values(circuits).reduce((n,c)=>n+localNand(c),0),inventory);
    assert.equal(circuits.root.gateCount,flattened);
    assert.equal(circuits.root.nState,1);
    for(const key of ['repeat','brake'])assert.equal(circuits[key].netlist,flagshipPrimitives()[key].netlist);
    assert.ok(certify(circuits.compare,32,false,resolve)>0);
    assert.ok(certify(circuits.sum,32,true,resolve)>0);
    const original=circuits.sumBlock;
    const tail=original.netlist.slice(-28);
    const swapped={...original,netlist:original.netlist.slice(0,-28)+tail.slice(14)+tail.slice(0,14)};
    const mutated=(cpu,id)=>id===original.id?swapped:resolve(cpu,id);
    assert.throws(()=>certify(circuits.sum,32,true,mutated),/BDD functions differ/);
    assert.throws(()=>evaluate(circuits.sum,'0x'+'00'.repeat(12),'0x',(cpu,id)=>
      id===original.id?{...original,nOut:1}:resolve(cpu,id)),/REF shape/);
    let seed=0xa41c98d2;
    const random=()=>{
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
      return BigInt(seed>>>0);
    };
    const max=0xffffffffn;
    const edges=[[max,1n,max],[max,0n,max],[0n,0n,0n],[0xffn,1n,0x100n],[0xffffn,1n,0x10000n]];
    for(const [used,amount,limit] of [...edges,...Array.from({length:2000},()=>[random(),random(),random()])]){
      assert.equal(evaluate(circuits.compare,encodeInputs(circuits.compare.fields,{amount,limit}),'0x',resolve).output,amount<=limit?'0x01':'0x00');
      assert.equal(evaluate(circuits.sum,encodeInputs(circuits.sum.fields,{used,amount,limit}),'0x',resolve).output,used+amount<=limit?'0x01':'0x00');
    }
  });
}
