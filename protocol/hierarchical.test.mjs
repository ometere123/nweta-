import assert from 'node:assert/strict';
import test from 'node:test';
import {certify} from './bdd.mjs';
import {flagshipPrimitives} from './flagship.mjs';
import {hierarchicalGraph,localNand} from './hierarchical.mjs';
import {encodeInputs,evaluate} from './netlist.mjs';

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
