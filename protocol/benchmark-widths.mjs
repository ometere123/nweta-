// Isolated design comparison. This file does not change release circuit bytes.
import assert from 'node:assert/strict';
import {Builder, bytes, encodeInputs, evaluate} from './netlist.mjs';
import {originals} from './catalog.mjs';
import {execFileSync} from 'node:child_process';
import {TapeRpc} from './rpc.mjs';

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

function cap(width,style,sum) {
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

const published=Object.fromEntries(originals().map(circuit=>[circuit.id,circuit]));
const compare32=cap(32,'carry',false);
const sum32=cap(32,'carry',true);
const processor='0x00000000000000000000000000000000000000aa';
const children=[compare32,sum32,published.C07,published.C08,published.C06]
  .map((circuit,i)=>({...circuit,processor,id:String(i+1)}));
const [compare,sum,repeat,brake,quorum]=children;
const resolve=(cpu,id)=>children.find(circuit=>circuit.processor===cpu&&circuit.id===id);

function composition(fields,build,profile,inventory) {
  const builder=new Builder(fields);
  let referencedGates=0;
  function ref(child,pins){
    referencedGates+=child.gateCount;
    return builder.ref(child,pins)[0];
  }
  const outputs=build(builder,builder.inputs,ref);
  const circuit=builder.finish(profile,Array.isArray(outputs)?outputs:[outputs]);
  const rootNand=circuit.gateCount-referencedGates;
  const gateCount=rootNand+inventory.reduce((total,c)=>total+c.gateCount,0);
  const nand=gateCount-1; // One C08 latch and no native latch in the root.
  const publications=inventory.length+1;
  const nativeValueWei=BigInt(nand+1)*100000000000000n+2n*660000000000000n+BigInt(publications)*1300000000000000n;
  console.log(JSON.stringify({profile,publications,nand,latch:1,rootNand,rootFlattenedGates:circuit.gateCount,nativeValueWei:String(nativeValueWei)}));
  return circuit;
}

const lean=composition(
  [['amount',32],['available',32],['approvalThreshold',32],['approved',1],['seen',1],['violation',1],['reset',1]],
  (b,i,ref)=>b.all([
    ref(compare,[...i.amount,...i.available]),
    b.or(ref(compare,[...i.amount,...i.approvalThreshold]),i.approved[0]),
    ref(repeat,[...i.seen,...i.approved]),
    ref(brake,[...i.violation,...i.reset]),
  ]),'exact headroom',[compare,repeat,brake],
);
for(const amount of [0n,1n,24n,25n,26n,0xffffffffn])
for(const prior of [0,1])
for(const approved of [0,1])
for(const seen of [0,1]){
  const values={amount,available:25,approvalThreshold:24,approved,seen,violation:Number(amount>25n),reset:0};
  const blocked=prior||values.violation;
  const expected=Number(!blocked&&(amount<=24n||approved)&&(!seen||approved));
  assert.deepEqual(evaluate(lean,encodeInputs(lean.fields,values),prior?'0x01':'0x00',resolve),{output:expected?'0x01':'0x00',state:blocked?'0x01':'0x00'});
}

const reuseFields=[['used',32],['amount',32],['allowance',32],['delegated',1],['now',32],['starts',32],['ends',32],['seen',1],['cleared',1],['violation',1],['reset',1]];
function reuseOutputs(b,i,ref){
  const brakeAllowed=ref(brake,[...i.violation,...i.reset]);
  return [b.all([
    ref(sum,[...i.used,...i.amount,...i.allowance]),i.delegated[0],
    ref(compare,[...i.starts,...i.now]),ref(compare,[...i.now,...i.ends]),
    ref(repeat,[...i.seen,...i.cleared]),brakeAllowed,
  ]),brakeAllowed];
}
const reuse=composition(
  reuseFields,(b,i,ref)=>reuseOutputs(b,i,ref)[0],'exact shared sum and comparison',[compare,sum,repeat,brake],
);
const multi=composition(reuseFields,reuseOutputs,'exact shared arithmetic with explicit brake output',[compare,sum,repeat,brake]);
for(const now of [0,19,20,30,31,0xffffffff])
for(const amount of [0,1,9,10,11,0xffffffff])
for(const delegated of [0,1])
for(const prior of [0,1])
for(const violation of [0,1])
for(const reset of [0,1]){
  const values={used:90,amount,allowance:100,delegated,now,starts:20,ends:30,seen:1,cleared:1,violation,reset};
  const blocked=Boolean(violation||(prior&&!reset));
  const allowed=Boolean(delegated&&90+amount<=100&&now>=20&&now<=30&&!blocked);
  const input=encodeInputs(reuse.fields,values), state=prior?'0x01':'0x00', next=blocked?'0x01':'0x00';
  assert.deepEqual(evaluate(reuse,input,state,resolve),{output:allowed?'0x01':'0x00',state:next});
  assert.deepEqual(evaluate(multi,input,state,resolve),{output:blocked?'0x00':allowed?'0x03':'0x02',state:next});
}
// The general quorum design is used separately, matching the current R02 split.
const generalNand=compare.gateCount+sum.gateCount+repeat.gateCount+brake.gateCount-1+
  reuse.gateCount-(sum.gateCount+2*compare.gateCount+repeat.gateCount+brake.gateCount)+quorum.gateCount;
console.log(JSON.stringify({profile:'exact shared arithmetic with general quorum',nand:generalNand,latch:1,publications:6,nativeValueWei:String(BigInt(generalNand+1)*100000000000000n+2n*660000000000000n+6n*1300000000000000n)}));

// Canonical reduced ordered BDD with a shared LSB-first, interleaved variable order.
// The oracle uses signed base-2 borrow across columns, independently of the NAND generator.
function certify(circuit,width,sum) {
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
  const signals=[0,1];
  for(let bus=0;bus<count;bus++)for(let bit=0;bit<width;bit++)signals.push(node(bit*count+bus,0,1));
  const raw=bytes(circuit.netlist);
  const u24=offset=>raw[offset]*65536+raw[offset+1]*256+raw[offset+2];
  for(let p=0;p<raw.length;p+=7){
    assert.equal(raw[p],0);
    signals.push(nand(signals[u24(p+1)],signals[u24(p+4)]));
  }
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
  assert.equal(signals.at(-1),oracle(0,0,0),'BDD functions differ');
  return nodes.length;
}

// Confirm the checker catches an inverted authorization bit.
{
  const victim=cap(32,'carry',true);
  const output=(1+victim.nIn+victim.gateCount).toString(16).padStart(6,'0');
  const mutated={...victim,gateCount:victim.gateCount+1,netlist:victim.netlist+'00'+output+output};
  assert.throws(()=>certify(mutated,32,true),/BDD functions differ/);
}

for(const width of [8,16,20,24,32,64]){
  for(const sum of [false,true]){
    for(const style of ['current','carry']){
      const circuit=cap(width,style,sum);
      const max=(1n<<BigInt(width))-1n;
      const values=sum?{used:max,amount:1n,limit:max}:{amount:max,limit:max};
      assert.equal(evaluate(circuit,encodeInputs(circuit.fields,values)).output,sum?'0x00':'0x01');
      const depths=[0,0,...Array(circuit.nIn).fill(0)];
      const raw=bytes(circuit.netlist);
      const signal=p=>raw[p]*65536+raw[p+1]*256+raw[p+2];
      for(let p=0;p<raw.length;p+=7)depths.push(1+Math.max(depths[signal(p+1)],depths[signal(p+4)]));
      console.log(JSON.stringify({width,policy:sum?'used + amount <= limit':'amount <= limit',style,nand:circuit.gateCount,depth:depths.at(-1),bddNodes:certify(circuit,width,sum)}));
    }
  }
}

if(process.argv[2]){
  const port=process.argv[2];
  if(!/^\d{4,5}$/.test(port))throw Error('Expected a localhost Anvil port');
  const url='http://127.0.0.1:'+port;
  const rpc=new TapeRpc(url);
  assert.match(await rpc.rpc('web3_clientVersion'),/^anvil\//i);
  const block=await rpc.pin();
  const cpu='0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355';
  const transistor='0x8e71FC45ff47E5a7bA1ad2960793ebAdD2739D9e';
  const sender='0x000000000000000000000000000000000000dEaD';
  const cast=(...args)=>execFileSync('cast',args.map(String),{encoding:'utf8'}).trim();
  const read=(address,signature)=>BigInt(cast('call',address,signature,'--rpc-url',url).split(/\s/)[0]);
  const send=(address,signature,args,value)=>{
    const result=JSON.parse(cast('send',address,signature,...args,'--from',sender,'--unlocked','--rpc-url',url,'--value',value,'--json'));
    assert.equal(BigInt(result.status),1n);
    return result;
  };
  const profilesOnly=process.argv[3]==='profiles';
  const variants=[];
  for(const width of [8,32])for(const sum of [false,true])for(const style of ['current','carry'])variants.push({width,sum,style,circuit:cap(width,style,sum)});
  function rootNand(root){
    const raw=bytes(root.netlist);
    let nand=0;
    for(let p=0;p<raw.length;){
      if(raw[p]===0){nand++;p+=7;}
      else{assert.equal(raw[p],2);p+=31+3*raw[p+29];}
    }
    return nand;
  }
  const nand=profilesOnly
    ?children.reduce((total,c)=>total+c.gateCount-c.nState,0)+[lean,reuse,multi].reduce((total,c)=>total+rootNand(c),0)
    :variants.reduce((total,v)=>total+v.circuit.gateCount,0);
  const snapshot=await rpc.rpc('evm_snapshot');
  try{
    await rpc.rpc('anvil_impersonateAccount',[sender]);
    await rpc.rpc('anvil_setBalance',[sender,'0xde0b6b3a7640000']);
    const mintPrice=read(transistor,'mintPrice()(uint256)');
    const mintFee=read(transistor,'protocolFee()(uint256)');
    const fee=read(cpu,'TAPEOUT_FEE()(uint256)');
    send(transistor,'mint(uint256,uint256)',[0,nand],mintPrice*BigInt(nand)+mintFee);
    if(profilesOnly)send(transistor,'mint(uint256,uint256)',[1,1],mintPrice+mintFee);
    const topic=cast('keccak','TapedOut(uint256,address,uint32,uint32)');
    async function publish(circuit){
      const receipt=send(cpu,'tapeout(bytes,uint32,uint32)',[circuit.netlist,circuit.nIn,circuit.nOut],fee);
      const event=receipt.logs.find(log=>log.address.toLowerCase()===cpu.toLowerCase()&&log.topics[0]===topic);
      assert.ok(event);
      const id=BigInt(event.topics[1]).toString();
      const metadata=await rpc.metadata(cpu,id,receipt.blockNumber);
      for(const [key,value] of Object.entries(metadata))assert.equal(value,circuit[key]);
      return {id,block:receipt.blockNumber,registrationGas:Number(BigInt(receipt.gasUsed))};
    }
    if(profilesOnly){
      const actualIds=new Map();
      for(const child of children)actualIds.set(child.id,(await publish(child)).id);
      for(const root of [lean,reuse,multi]){
        const data=Buffer.from(bytes(root.netlist));
        for(let p=0;p<data.length;){
          if(data[p]===0){p+=7;continue;}
          assert.equal(data[p],2);
          const id=data.readBigUInt64BE(p+21).toString();
          assert.ok(actualIds.has(id));
          Buffer.from(cpu.slice(2),'hex').copy(data,p+1);
          data.writeBigUInt64BE(BigInt(actualIds.get(id)),p+21);
          p+=31+3*data[p+29];
        }
        const bound={...root,netlist:'0x'+data.toString('hex')};
        const deployment=await publish(bound);
        const values=root===lean
          ?{amount:25,available:25,approvalThreshold:24,approved:1,seen:1,violation:0,reset:0}
          :{used:90,amount:10,allowance:100,delegated:1,now:20,starts:20,ends:30,seen:1,cleared:1,violation:0,reset:0};
        let stepGas;
        for(const violation of [0,1]){
          const input=encodeInputs(root.fields,{...values,violation});
          const prior='0x00';
          const expected=evaluate(root,input,prior,resolve);
          assert.equal(expected.output,violation?'0x00':root===multi?'0x03':'0x01');
          assert.deepEqual(await rpc.run(cpu,deployment.id,bound,input,prior,deployment.block),expected);
          const data=cast('calldata','step(uint256,bytes,bytes)',deployment.id,prior,input);
          const gas=Number(BigInt(await rpc.rpc('eth_estimateGas',[{to:cpu,data}])));
          if(!violation)stepGas=gas;
        }
        console.log(JSON.stringify({forkBlock:Number(BigInt(block)),profile:root.id,stepGas,registrationGas:deployment.registrationGas}));
      }
    }else for(const {width,sum,style,circuit} of variants){
      const {id,block:registrationBlock,registrationGas}=await publish(circuit);
      const input='0x'+'00'.repeat(circuit.nIn/8);
      assert.equal((await rpc.run(cpu,id,circuit,input,'0x',registrationBlock)).output,'0x01');
      const data=cast('calldata','eval(uint256,bytes)',id,input);
      const evalGas=Number(BigInt(await rpc.rpc('eth_estimateGas',[{to:cpu,data}])));
      console.log(JSON.stringify({forkBlock:Number(BigInt(block)),width,sum,style,evalGas,registrationGas}));
    }
  }finally{
    assert.equal(await rpc.rpc('evm_revert',[snapshot]),true);
  }
}
