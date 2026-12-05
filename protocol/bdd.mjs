import assert from 'node:assert/strict';
import {bytes,hex} from './netlist.mjs';

// Canonical reduced ordered BDD with a shared LSB-first, interleaved variable order.
// The oracle uses signed base-2 borrow across columns, independently of the NAND generator.
export function certify(circuit,width,sum,resolve=()=>undefined) {
  const count=sum?3:2;
  const nodes=[{level:Infinity},{level:Infinity}];
  const unique=new Map();
  const memo=new Map();
  function node(level,lo,hi){
    if(lo===hi)return lo;
    const key=[level,lo,hi].join(':');
    if(unique.has(key))return unique.get(key);
    if(nodes.length>=250000)throw Error('BDD resource limit');
    const index=nodes.length;
    nodes.push({level,lo,hi});unique.set(key,index);
    return index;
  }
  function nand(a,b){
    if(a===0||b===0)return 1;
    if(a===1&&b===1)return 0;
    const key=[Math.min(a,b),Math.max(a,b)].join(':');
    if(memo.has(key))return memo.get(key);
    const level=Math.min(nodes[a].level,nodes[b].level);
    const branch=(n,k)=>nodes[n].level===level?nodes[n][k]:n;
    const result=node(level,nand(branch(a,'lo'),branch(b,'lo')),nand(branch(a,'hi'),branch(b,'hi')));
    memo.set(key,result);return result;
  }
  const pins=[];
  for(let bus=0;bus<count;bus++)for(let bit=0;bit<width;bit++)pins.push(node(bit*count+bus,0,1));
  function symbolic(c,inputs,depth=0){
    assert.ok(depth<=4&&c.nState===0&&inputs.length===c.nIn,'BDD circuit bounds');
    const signals=[0,1,...inputs], raw=bytes(c.netlist);
    let gates=0;
    const u24=offset=>{
      assert.ok(offset+3<=raw.length,'truncated signal');
      const index=raw[offset]*65536+raw[offset+1]*256+raw[offset+2];
      assert.ok(index<signals.length,'invalid signal');
      return signals[index];
    };
    for(let p=0;p<raw.length;){
      if(raw[p]===0){
        signals.push(nand(u24(p+1),u24(p+4)));p+=7;gates++;
      }else{
        assert.ok(raw[p]===2&&p+31<=raw.length,'invalid symbolic record');
        const child=resolve(hex(raw.slice(p+1,p+21)),BigInt(hex(raw.slice(p+21,p+29))).toString());
        const ni=raw[p+29],no=raw[p+30];
        assert.ok(child&&child.nIn===ni&&child.nOut===no,'REF shape');
        const bound=Array.from({length:ni},(_,i)=>u24(p+31+3*i));
        signals.push(...symbolic(child,bound,depth+1));
        p+=31+3*ni;gates+=child.gateCount;
      }
    }
    assert.equal(gates,c.gateCount,'BDD gate metadata');
    return signals.slice(-c.nOut);
  }
  const [result]=symbolic(circuit,pins);
  const oracleMemo=new Map();
  function oracle(level,borrow,value){
    if(level===count*width)return Number(borrow>=0);
    const key=[level,borrow,value].join(':');
    if(oracleMemo.has(key))return oracleMemo.get(key);
    const columnEnd=level%count===count-1;
    const next=bit=>columnEnd
      ?oracle(level+1,Math.floor((borrow+value+bit)/2),0)
      :oracle(level+1,borrow,value-bit);
    const result=node(level,next(0),next(1));oracleMemo.set(key,result);
    return result;
  }
  assert.equal(result,oracle(0,0,0),'BDD functions differ');
  return nodes.length;
}
