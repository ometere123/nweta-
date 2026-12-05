// Read-only mainnet attestation plus isolated, unsigned Anvil rehearsal.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {flagshipPrimitives} from './flagship.mjs';
import {evaluate,pack} from './netlist.mjs';
import {TapeRpc} from './rpc.mjs';

const [port,blockText]=process.argv.slice(2);
if(!/^\d{4,5}$/.test(port??'')||!/^\d+$/.test(blockText??''))throw Error('Usage: node protocol/prepare-stage-one.mjs <localhost Anvil port> <mainnet fork block>');
const url='http://127.0.0.1:'+port;
const mainUrl='https://rpc.xlayer.tech';
const main=new TapeRpc(mainUrl),fork=new TapeRpc(url);
const owner='0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710';
const factory='0x1f09DAeFA827f02CBb40967cc91b259763760761';
const cpu='0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355';
const transistors='0x8e71FC45ff47E5a7bA1ad2960793ebAdD2739D9e';
const oracle='0x420000000000000000000000000000000000000F';
const implementationSlot='0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';
const beaconSlot='0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50';
const hex=value=>'0x'+BigInt(value).toString(16);
const block=hex(blockText);
const cast=(...args)=>execFileSync('cast',args.map(String),{encoding:'utf8'}).trim();
const keccak=input=>execFileSync('cast',['keccak'],{input,encoding:'utf8'}).trim();
const num=result=>BigInt(result.split(/\s/)[0]);
const lower=value=>value.toLowerCase();
const read=(target,sig,...args)=>cast('call',target,sig,...args,'--rpc-url',mainUrl,'--block',blockText);
const addressAt=async (target,slot,at)=>'0x'+(await main.rpc('eth_getStorageAt',[target,slot,at])).slice(-40);
const codeHash=async (target,at)=>keccak(await main.rpc('eth_getCode',[target,at]));
const previous=hex(77702281);
const maxFee=50_000_000n,priorityFee=1n;

assert.equal(BigInt(await main.rpc('eth_chainId')),196n);
assert.match(await fork.rpc('web3_clientVersion'),/^anvil\//i);
assert.equal(await fork.pin(),block);
const header=await main.rpc('eth_getBlockByNumber',[block,false]);
assert.equal((await fork.rpc('eth_getBlockByNumber',[block,false])).hash,header.hash);
const balance=BigInt(await main.rpc('eth_getBalance',[owner,block]));
const nonce=BigInt(await main.rpc('eth_getTransactionCount',[owner,block]));
assert.equal(BigInt(await main.rpc('eth_getTransactionCount',[owner,'pending'])),nonce,'Pending or intervening transaction');
assert.ok(BigInt(await main.rpc('eth_gasPrice'))<=maxFee,'Network gas price exceeds ceiling');
assert.equal(read(factory,'isCPU(address)(bool)',cpu),'true');
assert.equal(lower(read(cpu,'transistors()(address)')),lower(transistors));
assert.equal(lower(read(transistors,'circuits()(address)')),lower(cpu));
const history=await Promise.all([['factory',factory],['processor',cpu],['transistors',transistors]].map(async ([kind,target])=>{
  const pointerSlot=kind==='factory'?implementationSlot:beaconSlot;
  const pointer=await addressAt(target,pointerSlot,block);
  assert.equal(pointer,await addressAt(target,pointerSlot,previous),kind+' pointer changed');
  const deploymentHash=await codeHash(target,block);
  assert.equal(deploymentHash,await codeHash(target,previous),kind+' code changed');
  const beaconHash=kind==='factory'?null:await codeHash(pointer,block);
  if(beaconHash)assert.equal(beaconHash,await codeHash(pointer,previous),kind+' beacon code changed');
  const implementationAt=async at=>kind==='factory'?pointer:'0x'+(await main.call(pointer,'0x5c60da1b',at)).slice(-40);
  const implementation=await implementationAt(block);
  assert.equal(implementation,await implementationAt(previous),kind+' implementation changed');
  const implementationHash=await codeHash(implementation,block);
  assert.equal(implementationHash,await codeHash(implementation,previous),kind+' implementation code changed');
  return {kind,target,deploymentHash,beacon:kind==='factory'?null:pointer,beaconHash,implementation,implementationHash};
}));
const nand=num(read(transistors,'balanceOf(address,uint256)(uint256)',owner,0));
const latch=num(read(transistors,'balanceOf(address,uint256)(uint256)',owner,1));
const observedNextCircuitId=num(read(cpu,'nextId()(uint256)'));
assert.equal(nand,6n,'Reserved C01 inventory changed');
assert.equal(latch,0n,'Existing LATCH inventory changed');
const unit=num(read(transistors,'mintPrice()(uint256)'));
const mintFee=num(read(transistors,'protocolFee()(uint256)'));
const tapeFee=num(read(cpu,'TAPEOUT_FEE()(uint256)'));
assert.deepEqual([unit,mintFee,tapeFee],[100_000_000_000_000n,660_000_000_000_000n,1_300_000_000_000_000n]);
const {repeat,brake}=flagshipPrimitives();
assert.equal(repeat.gateCount+brake.gateCount-brake.nState,15);
const tapes=[[repeat,'C07'],[brake,'C08']];
const order=[
  {label:'Mint 15 NAND',to:transistors,signature:'mint(uint256,uint256)',args:[0,15],value:15n*unit+mintFee},
  {label:'Mint one LATCH',to:transistors,signature:'mint(uint256,uint256)',args:[1,1],value:unit+mintFee},
  ...tapes.map(([circuit,label])=>({label,to:cpu,signature:'tapeout(bytes,uint32,uint32)',args:[circuit.netlist,circuit.nIn,circuit.nOut],value:tapeFee,circuit})),
];
const rows=[];
const snapshot=await fork.rpc('evm_snapshot');
try{
  await fork.rpc('anvil_impersonateAccount',[owner]); // Keep the actual pinned balance. No top-up.
  const subject=cast('keccak','TapedOut(uint256,address,uint32,uint32)');
  for(const [index,operation] of order.entries()){
    const {label,to,signature,args,value,circuit}=operation;
    const data=cast('calldata',signature,...args);
    const request={from:owner,to,data,value:hex(value),nonce:hex(nonce+BigInt(index)),
      maxFeePerGas:hex(maxFee),maxPriorityFeePerGas:hex(priorityFee)};
    const estimate=BigInt(await fork.rpc('eth_estimateGas',[request]));
    const gas=(estimate*120n+99n)/100n;
    const l1=num(read(oracle,'getL1FeeUpperBound(uint256)(uint256)',(data.length-2)/2+256));
    const operator=num(read(oracle,'getOperatorFee(uint256)(uint256)',gas));
    assert.equal(l1+operator,0n,'Network fee assumptions changed');
    const hash=await fork.rpc('eth_sendTransaction',[{...request,gas:hex(gas)}]);
    let receipt;
    for(let attempt=0;attempt<20&&!receipt;attempt++){
      receipt=await fork.rpc('eth_getTransactionReceipt',[hash]);
      if(!receipt){
        if(attempt===2)await fork.rpc('evm_mine');
        await delay(250);
      }
    }
    assert.ok(receipt,'Missing localhost receipt for '+label+' '+hash);
    assert.equal(receipt?.status,'0x1');
    const row={label,signature,unsignedTransaction:{chainId:196,type:2,...request,gas:hex(gas)},
      valueWei:String(value),estimateGas:String(estimate),gasLimit:String(gas),forkGasUsed:String(BigInt(receipt.gasUsed)),
      l1FeeUpperBoundWei:String(l1),operatorFeeWei:String(operator),maximumWei:String(value+gas*maxFee+l1+operator),
      expectedTopics:[...new Set(receipt.logs.map(log=>log.topics[0]))]};
    if(circuit){
      const event=receipt.logs.find(log=>lower(log.address)===lower(cpu)&&log.topics[0]===subject);
      assert.ok(event,'Tape-out receipt missing');
      const id=BigInt(event.topics[1]).toString();
      const metadata=await fork.metadata(cpu,id,receipt.blockNumber);
      for(const key of Object.keys(metadata))assert.equal(metadata[key],circuit[key],key);
      assert.equal(lower(cast('call',cpu,'ownerOf(uint256)(address)',id,'--rpc-url',url)),lower(owner));
      for(let pins=0;pins<1<<circuit.nIn;pins++)for(let old=0;old<1<<circuit.nState;old++){
        const input=pack(Array.from({length:circuit.nIn},(_,i)=>(pins>>i)&1));
        const state=pack(Array.from({length:circuit.nState},(_,i)=>(old>>i)&1));
        assert.deepEqual(await fork.run(cpu,id,circuit,input,state,receipt.blockNumber),evaluate(circuit,input,state));
      }
      Object.assign(row,{dimensions:[circuit.nIn,circuit.nOut,circuit.nState,circuit.gateCount],
        netlistKeccak256:cast('keccak',circuit.netlist),vectors:1<<(circuit.nIn+circuit.nState)});
    }
    rows.push(row);
  }
  for(const [kind,expected] of [[0,6n],[1,0n]])assert.equal(num(cast('call',transistors,
    'balanceOf(address,uint256)(uint256)',owner,kind,'--rpc-url',url)),expected,'Reserved inventory postcondition failed');
}finally{
  assert.equal(await fork.rpc('evm_revert',[snapshot]),true);
}
const maximum=rows.reduce((total,row)=>total+BigInt(row.maximumWei),0n);
assert.ok(balance>maximum,'Insufficient pinned deployer balance');
// The d8 release freeze is the selected reference; flat stays listed as the fallback.
const artifacts=Object.fromEntries(['docs/release-freeze.json','docs/modular-shared.json','docs/flagship-shared.json','frontend/lib/shared-account-bytecode.json','circuits/authorization.json']
  .map(file=>[file,createHash('sha256').update(execFileSync('git',['show','HEAD:'+file])).digest('hex')]));
const bytecode=JSON.parse(readFileSync('frontend/lib/shared-account-bytecode.json','utf8'));
assert.equal((await main.rpc('eth_getBlockByNumber',[block,false])).hash,header.hash,'Pinned block changed');
console.log(JSON.stringify({stage:'C07 + C08',release:'d8',authorization:'pending',chainId:196,block:Number(blockText),blockHash:header.hash,
  deployer:owner,balanceWei:String(balance),reservedC01Nand:String(nand),existingLatch:String(latch),firstNonce:String(nonce),
  baseFeeWei:String(BigInt(header.baseFeePerGas)),observedGasPriceWei:String(BigInt(await main.rpc('eth_gasPrice'))),
  maxFeePerGasWei:String(maxFee),maxPriorityFeePerGasWei:String(priorityFee),attestation:history,
  artifacts,creationBytecodeKeccak256:keccak(bytecode.creation),
  runtimeTemplateKeccak256:keccak(bytecode.runtime),observedNextCircuitId:String(observedNextCircuitId),transactions:rows,
  protocolValueWei:String(order.reduce((total,row)=>total+row.value,0n)),maximumWei:String(maximum),
  minimumRemainderWei:String(balance-maximum),laterMainnetCircuitIds:null},null,2));
