import {Builder} from './netlist.mjs';
import {originals} from './catalog.mjs';

function carryCompare(builder,a,b) {
  let carry=builder.nand(a[0],builder.not(b[0]));
  for(let i=1;i<a.length;i++){
    const shared=builder.nand(a[i],b[i]);
    const noGenerate=builder.nand(b[i],shared);
    const propagate=builder.nand(a[i],shared);
    carry=builder.nand(noGenerate,builder.nand(carry,propagate));
  }
  return carry;
}

export function exactKernel(width,style,sum) {
  const fields=[['amount',width],['limit',width]];
  if(sum)fields.unshift(['used',width]);
  const builder=new Builder(fields);
  const {used,amount,limit}=builder.inputs;
  const a=sum?builder.add(used,amount):amount;
  // Full carry is a rejection bit when the limit is only width bits.
  const output=style==='current'
    ?builder.le(a,sum?[...limit,0]:limit)
    :sum?builder.and(carryCompare(builder,a.slice(0,width),limit),builder.not(a[width]))
        :carryCompare(builder,a,limit);
  if(style==='carry'&&output===builder.next-1){
    return {fields,nIn:builder.nIn,nOut:1,nState:0,gateCount:builder.gates,netlist:'0x'+Buffer.from(builder.records.flat()).toString('hex')};
  }
  return builder.finish('benchmark',[output]);
}

const reuseFields=[['used',32],['amount',32],['allowance',32],['delegated',1],['now',32],['starts',32],['ends',32],['seen',1],['cleared',1],['violation',1],['reset',1]];
export function sharedOutputs(b,i,ref,{brake,sum,compare,repeat}){
  const brakeAllowed=ref(brake,[...i.violation,...i.reset]);
  return [b.all([
    ref(sum,[...i.used,...i.amount,...i.allowance]),i.delegated[0],
    ref(compare,[...i.starts,...i.now]),ref(compare,[...i.now,...i.ends]),
    ref(repeat,[...i.seen,...i.cleared]),brakeAllowed,
  ]),brakeAllowed];
}

export function flagshipPrimitives(){
  const catalog=new Map(originals().map(circuit=>[circuit.id,circuit]));
  return {
    compare:{...exactKernel(32,'carry',false),id:'Compare32'},
    sum:{...exactKernel(32,'carry',true),id:'SumLimit32'},
    repeat:catalog.get('C07'),
    brake:catalog.get('C08'),
  };
}

export function flagshipRoot(children){
  const builder=new Builder(reuseFields);
  const refs=[];
  const output=sharedOutputs(builder,builder.inputs,(child,pins)=>{
    refs.push(Object.keys(children).find(key=>children[key]===child));
    return builder.ref(child,pins)[0];
  },children);
  return {...builder.finish('R02-shared',output),refs};
}
