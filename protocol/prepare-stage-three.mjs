// d8 Stage 3 proposal: six PolicyCircuit descriptors bound to the confirmed
// mainnet circuits 38-43, then the shared NwetaPolicyAccount. Read-only on
// mainnet; rehearsed on an isolated localhost fork. Nothing is signed.
// Descriptor addresses are CREATE-predicted from the deployer and nonce, so the
// REF child bindings in later descriptors are exact. The account row is a
// template until the owner supplies agent, approver, payout and policy terms.
// Usage: node protocol/prepare-stage-three.mjs <localhost Anvil port> <mainnet fork block>
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {Chain,CPU,FACTORY,OWNER,attest,checkCircuit,checkFrozen,referenceCircuits} from './stage-two.mjs';
import {TapeRpc} from './rpc.mjs';

const [port,blockText]=process.argv.slice(2);
if(!/^\d{4,5}$/.test(port??'')||!/^\d+$/.test(blockText??''))throw Error('Usage: node protocol/prepare-stage-three.mjs <port> <mainnet fork block>');
const url='http://127.0.0.1:'+port;
const main=new Chain(new TapeRpc('https://rpc.xlayer.tech')),fork=new Chain(new TapeRpc(url));
const hex=v=>'0x'+BigInt(v).toString(16);
const block=hex(blockText);
const cast=(...a)=>execFileSync('cast',a.map(String),{encoding:'utf8'}).trim();
const usdc='0xB6CEceAB302E2E4948951eE7843FC24E92933061';
const oracle='0x420000000000000000000000000000000000000F';
const maxFee=50_000_000n,priorityFee=1n;
const stageTwo=JSON.parse(readFileSync('docs/stage-two-verification.json','utf8'));
const stageOneRecord=JSON.parse(readFileSync('docs/xlayer-stage-one.json','utf8'));
const freeze=checkFrozen();
const ids={...stageTwo.circuitIds};
assert.deepEqual(ids,{sumBlock:'40',sum:'41',compare:'42',root:'43',repeat:'38',brake:'39'});

// ---- Read-only mainnet checks ----
assert.match(await fork.r('web3_clientVersion'),/^anvil\//i);
assert.equal(await fork.rpc.pin(),block);
const header=await main.r('eth_getBlockByNumber',[block,false]);
assert.equal((await fork.r('eth_getBlockByNumber',[block,false])).hash,header.hash);
await attest(main,stageOneRecord.attestation,block);
const circuits=referenceCircuits(ids);
const graph={};
for(const key of ['sumBlock','sum','compare','repeat','brake','root'])graph[key]=await checkCircuit(main,circuits[key],circuits,block);
const nonce=BigInt(await main.r('eth_getTransactionCount',[OWNER,block]));
assert.equal(BigInt(await main.r('eth_getTransactionCount',[OWNER,'pending'])),nonce,'Pending transaction exists');
assert.equal(nonce,10n,'Expected next nonce 10 after Stage 2');
const balance=await main.balance(block);
assert.equal(await main.balanceOf(0,block),6n);assert.equal(await main.balanceOf(1,block),0n);

// ---- Frozen bytecode ----
const contracts=fileURLToPath(new URL('../contracts/',import.meta.url));
const code=name=>{const b=execFileSync('forge',['inspect',name,'bytecode'],{cwd:contracts,encoding:'utf8'}).trim();
  assert.equal(createHash('sha256').update(b.slice(2)).digest('hex'),freeze.contracts[name].creationSha256,name+' bytecode differs from freeze');return b;};
const descriptorCode=code('PolicyCircuit'),accountCode=code('NwetaPolicyAccount');

// ---- Plan with CREATE-predicted addresses ----
const order=['sumBlock','sum','compare','repeat','brake','root'];
const address={};
order.forEach((key,i)=>address[key]=cast('compute-address',OWNER,'--nonce',String(nonce+BigInt(i))).match(/0x[0-9a-fA-F]{40}/)[0]);
const rows=[];
for(const [i,key] of order.entries()){
  const c=circuits[key];
  const children=(c.refs??[]).map(k=>address[k]);
  const args=[FACTORY,CPU,c.id,cast('keccak',c.netlist),'['+[c.nIn,c.nOut,c.nState,c.gateCount]+']','['+children+']'];
  rows.push({label:'Descriptor '+key+' (circuit '+c.id+')',kind:'descriptor',circuit:key,circuitId:c.id,predictedAddress:address[key],children,
    constructorArgs:args,data:descriptorCode+cast('abi-encode','f(address,address,uint256,bytes32,uint32[4],address[])',...args).slice(2),nonce:nonce+BigInt(i)});
}
const accountSig='f(address,address,address,address,(uint32,uint32,uint32,uint32,uint32,uint32,uint32),bytes32,address,address[5])';
const shared=[address.sum,address.sum,address.compare,'0x'+'00'.repeat(20),address.root];
// Placeholder roles and terms for gas only; the owner supplies the real ones.
const placeholder={agent:'0x00000000000000000000000000000000000000a1',approver:'0x00000000000000000000000000000000000000b1',payout:'0x00000000000000000000000000000000000000c1'};

// ---- Fork rehearsal ----
const snapshot=await fork.r('evm_snapshot');
try{
  await fork.r('anvil_impersonateAccount',[OWNER]);
  const send=async (row,data)=>{
    const request={from:OWNER,data,nonce:hex(row.nonce),maxFeePerGas:hex(maxFee),maxPriorityFeePerGas:hex(priorityFee)};
    const estimate=BigInt(await fork.r('eth_estimateGas',[request]));
    const gas=(estimate*120n+99n)/100n;
    const hash=await fork.r('eth_sendTransaction',[{...request,gas:hex(gas)}]);
    let receipt;for(let i=0;i<40&&!receipt;i++){receipt=await fork.r('eth_getTransactionReceipt',[hash]);if(!receipt){if(i===2)await fork.r('evm_mine');await delay(250);}}
    assert.equal(receipt?.status,'0x1',row.label);
    const l1=BigInt(await main.call(oracle,cast('calldata','getL1FeeUpperBound(uint256)',(data.length-2)/2+256)));
    const op=BigInt(await main.call(oracle,cast('calldata','getOperatorFee(uint256)',gas)));
    assert.equal(l1+op,0n,'L1 or operator fee nonzero');
    Object.assign(row,{estimateGas:String(estimate),gasLimit:String(gas),forkGasUsed:String(BigInt(receipt.gasUsed)),
      l1FeeUpperBoundWei:String(l1),operatorFeeWei:String(op),maximumWei:String(gas*maxFee+l1+op),
      expectedActualWei:String(BigInt(receipt.gasUsed)*(BigInt(header.baseFeePerGas)+priorityFee)),deployed:receipt.contractAddress});
  };
  for(const row of rows){
    await send(row,row.data);
    assert.equal(row.deployed.toLowerCase(),row.predictedAddress.toLowerCase(),row.label+' address prediction');
    await fork.call(row.deployed,'0xfc735e99'); // verify(): attestation, metadata, hash and REF closure
  }
  const rootVerifyGas=BigInt(await fork.r('eth_estimateGas',[{to:address.root,data:'0xfc735e99'}]));
  assert.ok(rootVerifyGas<=2_500_000n,'Root verify exceeds cap');
  const now=Number(BigInt((await fork.r('eth_getBlockByNumber',['latest',false])).timestamp));
  const account={label:'NwetaPolicyAccount (template)',kind:'account',nonce:nonce+6n,sharedDescriptors:shared,
    constructorSignature:accountSig,ownerSuppliedInputs:['agent','approver','token (USDC '+usdc+')','policy terms (uint32 x7, micro-USDC and unix times)','task hash','payout recipient']};
  await send(account,accountCode+cast('abi-encode',accountSig,OWNER,placeholder.agent,placeholder.approver,usdc,
    '('+[1000000,500000,100000,250000,600000,now-1,now+30*86400]+')',cast('keccak','nweta-stage-3-template'),placeholder.payout,'['+shared+']').slice(2));
  const deployed=account.deployed;
  assert.equal((await fork.call(deployed,cast('calldata','modularSum()'))).slice(-1),'1','Account did not bind the d8 graph');
  delete account.deployed;
  rows.push(account);
  var rootGas=String(rootVerifyGas);
}finally{
  assert.equal(await fork.r('evm_revert',[snapshot]),true);
}
assert.equal((await main.r('eth_getBlockByNumber',[block,false])).hash,header.hash,'Pinned block changed');
const sum=k=>rows.reduce((t,r)=>t+BigInt(r[k]),0n);
const maximum=sum('maximumWei'),expected=sum('expectedActualWei');
console.log(JSON.stringify({stage:'d8 Stage 3',authorization:'pending',chainId:196,block:Number(blockText),blockHash:header.hash,deployer:OWNER,
  firstNonce:String(nonce),balanceWei:String(balance),baseFeeWei:String(BigInt(header.baseFeePerGas)),maxFeePerGasWei:String(maxFee),maxPriorityFeePerGasWei:String(priorityFee),
  confirmedCircuits:graph,rootVerifyGas:rootGas,
  note:'Descriptor rows are exact. The account row needs owner-supplied roles and terms; its gas comes from placeholders and its calldata must be regenerated and re-reviewed. Deploying out of order or with any intervening deployer transaction invalidates every predicted address.',
  transactions:rows.map(({data,...r})=>({...r,nonce:String(r.nonce),...(data?{unsignedTransaction:{chainId:196,type:2,from:OWNER,to:null,nonce:hex(r.nonce),value:'0x0',data,gas:hex(r.gasLimit),maxFeePerGas:hex(maxFee),maxPriorityFeePerGas:hex(priorityFee)}}:{})})),
  maximumWei:String(maximum),expectedActualWei:String(expected),
  remainingAfterMaximumWei:String(balance-maximum),expectedRemainingWei:String(balance-expected),
  additionalFundingRequiredWei:maximum>balance?String(maximum-balance):'0'},null,2));
