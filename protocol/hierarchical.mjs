import {Builder,bytes} from './netlist.mjs';
import {flagshipPrimitives,flagshipRoot} from './flagship.mjs';

function compareBit(builder,a,z,q){
  const t=builder.nand(a,z);
  return builder.nand(builder.nand(z,t),builder.nand(q,builder.nand(a,t)));
}

export function arithmeticBlocks(width){
  if(![4,8,16].includes(width))throw Error('Expected block width 4, 8 or 16');
  const compare=new Builder([['a',width],['z',width],['q',1]]);
  let compareCarry=compare.inputs.q[0];
  for(let bit=0;bit<width;bit++)compareCarry=compareBit(compare,compare.inputs.a[bit],compare.inputs.z[bit],compareCarry);
  const sum=new Builder([['a',width],['y',width],['z',width],['c',1],['q',1]]);
  const {a,y,z}=sum.inputs;
  let c=sum.inputs.c[0];
  let q=sum.inputs.q[0];
  for(let bit=0;bit<width;bit++){
    const t=sum.xor(a[bit],y[bit]);
    const s=sum.xor(t,c);
    c=sum.nand(sum.nand(a[bit],y[bit]),sum.nand(t,c));
    q=compareBit(sum,s,z[bit],q);
  }
  return {compareBlock:compare.finish('CompareBlock'+width,[compareCarry]),sumBlock:sum.finish('SumBlock'+width,[c,q])};
}

export function arithmeticWrappers(width,{compareBlock,sumBlock}){
  const compare=new Builder([['amount',32],['limit',32]]);
  const sum=new Builder([['used',32],['amount',32],['limit',32]]);
  const bus=(builder,field,offset)=>builder.inputs[field].slice(offset,offset+width);
  let q=1;
  let carry=[0,1];
  for(let offset=0;offset<32;offset+=width){
    [q]=compare.ref(compareBlock,[...bus(compare,'amount',offset),...bus(compare,'limit',offset),q]);
    carry=sum.ref(sumBlock,[...bus(sum,'used',offset),...bus(sum,'amount',offset),...bus(sum,'limit',offset),...carry]);
  }
  return {
    compare:{...compare.finish('Compare32-REF'+width,[q]),refs:Array(32/width).fill('compareBlock')},
    sum:{...sum.finish('SumLimit32-REF'+width,[sum.and(sum.not(carry[0]),carry[1])]),refs:Array(32/width).fill('sumBlock')},
  };
}

// Hybrid profiles keep the flat 157-NAND comparator. "wrapper" keeps a
// standalone 96-input sum-limit wrapper used by the budget, reserve and root.
// "direct" lets the root invoke sum blocks itself, removing one REF level,
// while the standalone wrapper still serves budget and reserve.
const rootFields=[['used',32],['amount',32],['allowance',32],['delegated',1],['now',32],['starts',32],['ends',32],['seen',1],['cleared',1],['violation',1],['reset',1]];
export function directSumRoot(width,{sumBlock,compare,repeat,brake}){
  if(32/width>4)throw Error('Direct sum blocks exceed the eight-child descriptor bound');
  const b=new Builder(rootFields);
  const i=b.inputs;
  const refs=[];
  const ref=(key,child,pins)=>{refs.push(key);return b.ref(child,pins);};
  const [brakeAllowed]=ref('brake',brake,[...i.violation,...i.reset]);
  let carry=[0,1];
  for(let offset=0;offset<32;offset+=width)
    carry=ref('sumBlock',sumBlock,[...i.used.slice(offset,offset+width),...i.amount.slice(offset,offset+width),
      ...i.allowance.slice(offset,offset+width),...carry]);
  const sumOk=b.and(b.not(carry[0]),carry[1]);
  const output=[b.all([sumOk,i.delegated[0],ref('compare',compare,[...i.starts,...i.now])[0],
    ref('compare',compare,[...i.now,...i.ends])[0],ref('repeat',repeat,[...i.seen,...i.cleared])[0],brakeAllowed]),brakeAllowed];
  return {...b.finish('R02-direct'+width,output),refs};
}

export function hierarchicalGraph(width){
  const processor='0x00000000000000000000000000000000000000aa';
  const circuits={};
  function bind(entries){
    for(const [key,circuit] of Object.entries(entries))
      circuits[key]={...circuit,processor,id:String(Object.keys(circuits).length+1)};
  }
  bind(arithmeticBlocks(width));
  bind(arithmeticWrappers(width,circuits));
  const {repeat,brake}=flagshipPrimitives();
  bind({repeat,brake});
  bind({root:flagshipRoot(circuits)});
  const index=new Map(Object.values(circuits).map(circuit=>[circuit.id,circuit]));
  return {circuits,resolve:(cpu,id)=>cpu===processor?index.get(id):undefined};
}

export function localNand(circuit){
  const raw=bytes(circuit.netlist);
  let count=0;
  for(let i=0;i<raw.length;){
    if(raw[i]===0){count++;i+=7;}
    else if(raw[i]===1)i+=4;
    else if(raw[i]===2)i+=31+3*raw[i+29];
    else throw Error('Invalid netlist opcode');
  }
  return count;
}
