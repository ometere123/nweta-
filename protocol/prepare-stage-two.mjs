// d8 Stage 2: read-only mainnet attestation of the verified Stage 1 circuits,
// then an isolated localhost-fork rehearsal of the remaining registrations and
// the Stage 3 descriptor/account deployment economics. Nothing is signed here.
// Usage: node protocol/prepare-stage-two.mjs <localhost Anvil port> <mainnet fork block>
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {flagshipPrimitives} from './flagship.mjs';
import {arithmeticBlocks,arithmeticWrappers,directSumRoot,localNand} from './hierarchical.mjs';
import {bytes,encodeInputs,evaluate,pack} from './netlist.mjs';
import {TapeRpc} from './rpc.mjs';

const [port,blockText]=process.argv.slice(2);
if(!/^\d{4,5}$/.test(port??'')||!/^\d+$/.test(blockText??''))throw Error('Usage: node protocol/prepare-stage-two.mjs <port> <mainnet fork block>');
const url='http://127.0.0.1:'+port,mainUrl='https://rpc.xlayer.tech';
const main=new TapeRpc(mainUrl),fork=new TapeRpc(url);
const owner='0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710';
const factory='0x1f09DAeFA827f02CBb40967cc91b259763760761';
const cpu='0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355';
const transistors='0x8e71FC45ff47E5a7bA1ad2960793ebAdD2739D9e';
const usdc='0xB6CEceAB302E2E4948951eE7843FC24E92933061';
const oracle='0x420000000000000000000000000000000000000F';
const stageOne=JSON.parse(readFileSync('docs/stage-one-verification.json','utf8'));
const stageOneRecord=JSON.parse(readFileSync('docs/xlayer-stage-one.json','utf8'));
const freeze=JSON.parse(readFileSync('docs/release-freeze.json','utf8'));
const hex=v=>'0x'+BigInt(v).toString(16);
const block=hex(blockText);
const cast=(...a)=>execFileSync('cast',a.map(String),{encoding:'utf8'}).trim();
const num=r=>BigInt(r.split(/\s/)[0]);
const lower=v=>v.toLowerCase();
const sha=h=>createHash('sha256').update(bytes(h)).digest('hex');
const read=(t,sig,...a)=>cast('call',t,sig,...a,'--rpc-url',mainUrl,'--block',blockText);
const forkRead=(t,sig,...a)=>cast('call',t,sig,...a,'--rpc-url',url);
const maxFee=50_000_000n,priorityFee=1n,cap=3_000_000n;
const TAPED_OUT='0xc11215e417669c143c8a07aeb778034c0a0a85ebdf305d64a629b19a7a9ce031';

// ---- Read-only mainnet checks at the pinned block ----
assert.equal(BigInt(await main.rpc('eth_chainId')),196n);
assert.match(await fork.rpc('web3_clientVersion'),/^anvil\//i);
assert.equal(await fork.pin(),block,'Fork must be pinned at the requested block');
const header=await main.rpc('eth_getBlockByNumber',[block,false]);
assert.equal((await fork.rpc('eth_getBlockByNumber',[block,false])).hash,header.hash);
assert.ok(BigInt(block)>=BigInt(stageOne.verifiedAtBlock),'Fork predates verified Stage 1');
const balance=BigInt(await main.rpc('eth_getBalance',[owner,block]));
const nonce=BigInt(await main.rpc('eth_getTransactionCount',[owner,block]));
assert.equal(nonce,5n,'Expected next nonce 5 after Stage 1');
assert.equal(BigInt(await main.rpc('eth_getTransactionCount',[owner,'pending'])),nonce,'Pending transaction exists');
for(const a of stageOneRecord.attestation){
  const code=async t=>cast('keccak',await main.rpc('eth_getCode',[t,block]));
  assert.equal(await code(a.target),a.deploymentHash,a.kind+' code changed');
  if(a.beacon)assert.equal(await code(a.beacon),a.beaconHash,a.kind+' beacon changed');
  assert.equal(await code(a.implementation),a.implementationHash,a.kind+' implementation changed');
}
assert.equal(read(factory,'isCPU(address)(bool)',cpu),'true');
const fees=[num(read(transistors,'mintPrice()(uint256)')),num(read(transistors,'protocolFee()(uint256)')),num(read(cpu,'TAPEOUT_FEE()(uint256)'))];
assert.deepEqual(fees,[100_000_000_000_000n,660_000_000_000_000n,1_300_000_000_000_000n],'TapeOut fees changed');
const [unit,mintFee,tapeFee]=fees;
assert.equal(num(read(transistors,'balanceOf(address,uint256)(uint256)',owner,0)),6n,'Reserved NAND changed');
assert.equal(num(read(transistors,'balanceOf(address,uint256)(uint256)',owner,1)),0n,'LATCH inventory changed');
const prims=flagshipPrimitives();
const confirmed={repeat:{...prims.repeat,processor:lower(cpu),id:stageOne.circuitIds.C07},brake:{...prims.brake,processor:lower(cpu),id:stageOne.circuitIds.C08}};
assert.deepEqual([confirmed.repeat.id,confirmed.brake.id],['38','39']);
const vectors=async (rpc,c,at)=>{let n=0;for(let p=0;p<1<<c.nIn;p++)for(let o=0;o<1<<c.nState;o++){
  const input=pack(Array.from({length:c.nIn},(_,b)=>(p>>b)&1)),state=pack(Array.from({length:c.nState},(_,b)=>(o>>b)&1));
  assert.deepEqual(await rpc.run(cpu,c.id,c,input,state,at),evaluate(c,input,state));n++;}return n;};
const stageOneCheck={};
for(const [key,label] of [['repeat','C07'],['brake','C08']]){
  const c=confirmed[key];
  assert.equal(lower(read(cpu,'ownerOf(uint256)(address)',c.id)),lower(owner),label+' owner');
  const meta=await main.metadata(cpu,c.id,block);
  for(const k of Object.keys(meta))assert.equal(meta[k],c[k],label+' '+k);
  assert.equal(sha(c.netlist),freeze.netlists[key].netlistSha256,label+' frozen hash');
  stageOneCheck[label]={id:c.id,owner,dimensions:[c.nIn,c.nOut,c.nState,c.gateCount],netlistKeccak256:cast('keccak',c.netlist),vectors:await vectors(main,c,block)};
}
// nextId() reports the last allocated ID (it read 37 before C07 became 38).
const predictedNextId=num(read(cpu,'nextId()(uint256)'))+1n;
assert.ok(predictedNextId>=40n);

// ---- Frozen bytecode for Stage 3 ----
const contracts=fileURLToPath(new URL('../contracts/',import.meta.url));
const bytecodeOf=name=>{const b=execFileSync('forge',['inspect',name,'bytecode'],{cwd:contracts,encoding:'utf8'}).trim();
  assert.equal(createHash('sha256').update(b.slice(2)).digest('hex'),freeze.contracts[name].creationSha256,name+' bytecode differs from freeze');return b;};
const descriptorCode=bytecodeOf('PolicyCircuit'),accountCode=bytecodeOf('NwetaPolicyAccount');

// ---- Fork rehearsal ----
const send=async (request,label)=>{
  const estimate=BigInt(await fork.rpc('eth_estimateGas',[request]));
  const gas=(estimate*120n+99n)/100n;
  const hash=await fork.rpc('eth_sendTransaction',[{...request,gas:hex(gas)}]);
  let receipt;for(let i=0;i<40&&!receipt;i++){receipt=await fork.rpc('eth_getTransactionReceipt',[hash]);if(!receipt){if(i===2)await fork.rpc('evm_mine');await delay(250);}}
  assert.ok(receipt,'Missing fork receipt '+label);assert.equal(receipt.status,'0x1',label);
  return {estimate,gas,receipt};
};
const fees2=async (data,gas)=>{const l1=num(read(oracle,'getL1FeeUpperBound(uint256)(uint256)',(data.length-2)/2+256));
  const op=num(read(oracle,'getOperatorFee(uint256)(uint256)',gas));return {l1,op};};
const snapshot=await fork.rpc('evm_snapshot');
const forkTopUp=10n**18n; // Fork-only: the actual balance cannot cover Stage 2. Never a mainnet action.
let rows=[],stage3=[],targets={},root,gasSamples=[],rootChecks=0,verifyGas;
try{
  await fork.rpc('anvil_impersonateAccount',[owner]);
  await fork.rpc('anvil_setBalance',[owner,hex(balance+forkTopUp)]);
  const blocks=arithmeticBlocks(8);
  const plan=[{label:'Mint 297 NAND',to:transistors,data:cast('calldata','mint(uint256,uint256)',0,297),value:297n*unit+mintFee}];
  let next=nonce;
  const run=async (op)=>{
    const request={from:owner,to:op.to,data:op.data,value:hex(op.value),nonce:hex(next++),maxFeePerGas:hex(maxFee),maxPriorityFeePerGas:hex(priorityFee)};
    const {estimate,gas,receipt}=await send(request,op.label);
    const {l1,op:operator}=await fees2(op.data,gas);
    assert.equal(l1+operator,0n,'L1 or operator fee nonzero');
    const row={label:op.label,unsignedTransaction:{chainId:196,type:2,...request,gas:hex(gas)},valueWei:String(op.value),
      estimateGas:String(estimate),gasLimit:String(gas),forkGasUsed:String(BigInt(receipt.gasUsed)),
      l1FeeUpperBoundWei:String(l1),operatorFeeWei:String(operator),maximumWei:String(op.value+gas*maxFee+l1+operator),
      expectedActualWei:String(op.value+BigInt(receipt.gasUsed)*BigInt(header.baseFeePerGas)+1n*BigInt(receipt.gasUsed))};
    rows.push(row);return {row,receipt};
  };
  await run(plan[0]);
  assert.equal(num(forkRead(transistors,'balanceOf(address,uint256)(uint256)',owner,0)),303n);
  const register=async (key,circuit,dependsOn)=>{
    const data=cast('calldata','tapeout(bytes,uint32,uint32)',circuit.netlist,circuit.nIn,circuit.nOut);
    const {row,receipt}=await run({label:'Register '+key,to:cpu,data,value:tapeFee});
    const events=receipt.logs.filter(l=>lower(l.address)===lower(cpu)&&l.topics[0]===TAPED_OUT);
    assert.equal(events.length,1);
    const id=BigInt(events[0].topics[1]).toString();
    const meta=await fork.metadata(cpu,id,receipt.blockNumber);
    for(const k of Object.keys(meta))assert.equal(meta[k],circuit[k],key+' '+k);
    assert.equal(lower(forkRead(cpu,'ownerOf(uint256)(address)',id)),lower(owner));
    const f=freeze.netlists[key];
    assert.deepEqual([circuit.nIn,circuit.nOut,circuit.nState,circuit.gateCount],f.shape,key+' shape');
    assert.equal(localNand(circuit),f.localNand,key+' local NAND');
    Object.assign(row,{circuit:key,forkCircuitId:id,predictedMainnetId:null,dimensions:[circuit.nIn,circuit.nOut,circuit.nState,circuit.gateCount],
      localNand:localNand(circuit),netlistKeccak256:cast('keccak',circuit.netlist),netlistSha256:sha(circuit.netlist),
      receiptDependent:dependsOn??null});
    return {...circuit,processor:lower(cpu),id,block:receipt.blockNumber};
  };
  targets.sumBlock=await register('sumBlock',blocks.sumBlock);
  assert.equal(sha(blocks.sumBlock.netlist),freeze.netlists.sumBlock.netlistSha256);
  const unused={...blocks.compareBlock,processor:lower(cpu),id:'0'};
  targets.sum=await register('sum',arithmeticWrappers(8,{sumBlock:targets.sumBlock,compareBlock:unused}).sum,{sumBlock:targets.sumBlock.id});
  targets.compare=await register('compare',prims.compare);
  assert.equal(sha(prims.compare.netlist),freeze.netlists.compare.netlistSha256);
  Object.assign(targets,confirmed);
  root=await register('root',directSumRoot(8,targets),{brake:'39',sumBlock:targets.sumBlock.id,compare:targets.compare.id,repeat:'38'});
  assert.deepEqual(root.refs,freeze.architecture.rootRefs);
  // Fork IDs equal predicted mainnet IDs only if nothing else registers first.
  rows.slice(1).forEach((r,i)=>r.predictedMainnetId=String(predictedNextId+BigInt(i)));
  assert.equal(rows[1].forkCircuitId,String(predictedNextId),'Fork allocation differs from mainnet counter');
  const nand=num(forkRead(transistors,'balanceOf(address,uint256)(uint256)',owner,0));
  const latch=num(forkRead(transistors,'balanceOf(address,uint256)(uint256)',owner,1));
  assert.deepEqual([nand,latch],[6n,0n],'Transistor consumption differs');

  // Graph semantics against the local reference evaluator (REF resolved by ID).
  const index=new Map(Object.values({...targets,root}).map(c=>[c.id,c]));
  const resolve=(p,id)=>lower(p)===lower(cpu)?index.get(id):undefined;
  const fields=Object.fromEntries(root.fields.map(([k,w])=>[k,w]));
  const rnd=w=>w===1?randomBytes(1)[0]&1:randomBytes(4).readUInt32LE()>>>(32-w);
  const fixed=[
    [{used:90,amount:10,allowance:100,delegated:1,now:20,starts:20,ends:30,seen:0,cleared:0,violation:0,reset:0},'0x00','0x03','0x00'],
    [{used:90,amount:11,allowance:100,delegated:1,now:20,starts:20,ends:30,seen:0,cleared:0,violation:0,reset:0},'0x00','0x02','0x00'],
    [{used:0xffffffff,amount:1,allowance:0xffffffff,delegated:1,now:1,starts:0,ends:2,seen:0,cleared:0,violation:0,reset:0},'0x00','0x02','0x00'],
    [{used:0,amount:0xffffffff,allowance:0xffffffff,delegated:1,now:1,starts:0,ends:2,seen:0,cleared:0,violation:0,reset:0},'0x00','0x03','0x00'],
    [{used:1,amount:1,allowance:5,delegated:1,now:1,starts:0,ends:2,seen:1,cleared:0,violation:0,reset:0},'0x00','0x02','0x00'],
    [{used:1,amount:1,allowance:5,delegated:1,now:1,starts:0,ends:2,seen:0,cleared:0,violation:1,reset:0},'0x00','0x00','0x01'],
    [{used:1,amount:1,allowance:5,delegated:1,now:1,starts:0,ends:2,seen:0,cleared:0,violation:0,reset:0},'0x01','0x00','0x01'],
    [{used:1,amount:1,allowance:5,delegated:1,now:1,starts:0,ends:2,seen:0,cleared:0,violation:0,reset:1},'0x01','0x03','0x00'],
  ];
  const samples=fixed.map(([v,prior,output,state])=>({v,prior,expected:{output,state}}));
  for(let i=0;i<48;i++)samples.push({v:Object.fromEntries(Object.entries(fields).map(([k,w])=>[k,rnd(w)])),prior:i%2?'0x01':'0x00'});
  const ones=Object.fromEntries(Object.entries(fields).map(([k,w])=>[k,w===32?0xffffffff:1]));
  samples.push({v:ones,prior:'0x00'},{v:ones,prior:'0x01'});
  for(const {v,prior,expected} of samples){
    const input=encodeInputs(root.fields,v);
    const reference=evaluate(root,input,prior,resolve);
    if(expected)assert.deepEqual(reference,expected,'Reference semantics changed');
    assert.deepEqual(await fork.run(cpu,root.id,root,input,prior,'latest'),reference,'Fork root differs from reference');
    const data=cast('calldata','step(uint256,bytes,bytes)',root.id,prior,input);
    gasSamples.push(BigInt(await fork.rpc('eth_estimateGas',[{to:cpu,data}])));rootChecks++;
  }

  // ---- Stage 3 economics (fork only): six descriptors, then the shared account ----
  const descriptors={};
  const deploy=async (label,code,sig,args)=>{
    const data=code+cast('abi-encode',sig,...args).slice(2);
    const request={from:owner,data,nonce:hex(next++),maxFeePerGas:hex(maxFee),maxPriorityFeePerGas:hex(priorityFee)};
    const {estimate,gas,receipt}=await send(request,label);
    const {l1,op}=await fees2(data,gas);
    stage3.push({label,estimateGas:String(estimate),gasLimit:String(gas),forkGasUsed:String(BigInt(receipt.gasUsed)),
      l1FeeUpperBoundWei:String(l1),operatorFeeWei:String(op),maximumWei:String(gas*maxFee+l1+op),
      expectedActualWei:String(BigInt(receipt.gasUsed)*(BigInt(header.baseFeePerGas)+1n))});
    return receipt.contractAddress;
  };
  for(const key of ['sumBlock','sum','compare','repeat','brake','root']){
    const c=key==='root'?root:targets[key];
    const children=(c.refs??[]).map(k=>descriptors[k]);
    descriptors[key]=await deploy('Descriptor '+key,descriptorCode,'f(address,address,uint256,bytes32,uint32[4],address[])',
      [factory,cpu,c.id,cast('keccak',c.netlist),'['+[c.nIn,c.nOut,c.nState,c.gateCount]+']','['+children+']']);
  }
  verifyGas=BigInt(await fork.rpc('eth_estimateGas',[{to:descriptors.root,data:'0xfc735e99'}]));
  assert.ok(verifyGas<=2_500_000n,'Root verify exceeds its cap');
  const now=Number(BigInt((await fork.rpc('eth_getBlockByNumber',['latest',false])).timestamp));
  // Placeholder roles: real agent, approver and payout addresses are owner-supplied before Stage 3.
  await deploy('NwetaPolicyAccount',accountCode,'f(address,address,address,address,(uint32,uint32,uint32,uint32,uint32,uint32,uint32),bytes32,address,address[5])',
    [owner,'0x00000000000000000000000000000000000000a1','0x00000000000000000000000000000000000000b1',usdc,
     '('+[1000000,500000,100000,250000,600000,now-1,now+3600]+')',cast('keccak','stage-3-economics'),'0x00000000000000000000000000000000000000c1',
     '['+[descriptors.sum,descriptors.sum,descriptors.compare,'0x'+'00'.repeat(20),descriptors.root]+']']);
}finally{
  assert.equal(await fork.rpc('evm_revert',[snapshot]),true);
}
assert.equal((await main.rpc('eth_getBlockByNumber',[block,false])).hash,header.hash,'Pinned block changed');
const sum=(list,k)=>list.reduce((t,r)=>t+BigInt(r[k]),0n);
const maximum=sum(rows,'maximumWei'),expected=sum(rows,'expectedActualWei');
const protocolValue=sum(rows,'valueWei');
const s3max=sum(stage3,'maximumWei'),s3exp=sum(stage3,'expectedActualWei');
const peak=gasSamples.reduce((a,b)=>a>b?a:b);
const short=v=>v>balance?String(v-balance):'0';
console.log(JSON.stringify({stage:'d8 Stage 2',release:'d8',authorization:'pending',chainId:196,block:Number(blockText),blockHash:header.hash,
  deployer:owner,balanceWei:String(balance),firstNonce:String(nonce),baseFeeWei:String(BigInt(header.baseFeePerGas)),
  maxFeePerGasWei:String(maxFee),maxPriorityFeePerGasWei:String(priorityFee),attestation:stageOneRecord.attestation,
  stageOneCircuits:stageOneCheck,predictedNextCircuitId:String(predictedNextId),
  receiptRule:'Wrapper and root calldata embed the sum block, comparator, C07 (38) and C08 (39) IDs. The executor must rebuild them from confirmed mainnet receipts and stop if any ID differs from predictedMainnetId.',
  forkOnlyTopUpWei:String(forkTopUp),transactions:rows,protocolValueWei:String(protocolValue),
  maximumWei:String(maximum),expectedActualWei:String(expected),
  additionalFundingRequiredWei:short(maximum),expectedRemainingWei:maximum>balance?'0 after exact top-up; '+String(maximum-expected)+' unused headroom':String(balance-expected),
  graph:{rootRefs:root.refs,rootChecks,rootStepGasPeak:String(peak),rootStepGasMin:String(gasSamples.reduce((a,b)=>a<b?a:b)),
    evaluatorCap:String(cap),headroomPercent:Number((cap-peak)*10000n/cap)/100,rootVerifyGas:String(verifyGas),transistorsAfter:{nand:6,latch:0}},
  stage3:{scope:'Fork economics only. Placeholder roles; not a proposal.',rows:stage3,maximumWei:String(s3max),expectedActualWei:String(s3exp)},
  remainingSettlementBudget:{maximumWei:String(maximum+s3max),additionalFundingWei:short(maximum+s3max)}},null,2));
