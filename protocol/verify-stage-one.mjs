// Read-only verification of executed Stage 1 from mainnet receipts.
// Usage: node protocol/verify-stage-one.mjs [docs/stage-one-submissions.log]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {flagshipPrimitives} from './flagship.mjs';
import {evaluate,pack} from './netlist.mjs';
import {TapeRpc} from './rpc.mjs';

// NWETA_STAGE_RPC may point at a localhost fork for rehearsal only.
const rpc=new TapeRpc(process.env.NWETA_STAGE_RPC??'https://rpc.xlayer.tech');
const record=JSON.parse(readFileSync('docs/xlayer-stage-one.json','utf8'));
const log=readFileSync(process.argv[2]??'docs/stage-one-submissions.log','utf8');
const hashes=[...log.matchAll(/label=.* hash=(0x[0-9a-fA-F]{64})/g)].map(m=>m[1]);
assert.equal(hashes.length,4,'Expected four submitted hashes');
const owner=record.deployer.toLowerCase();
const cpu='0x57f319cf056f72f48cf1dbb670f2a3db007aa355';
const tokens='0x8e71fc45ff47e5a7ba1ad2960793ebadd2739d9e';
const word=(n)=>'0x'+BigInt(n).toString(16).padStart(64,'0');
const {repeat,brake}=flagshipPrimitives();
const circuits=[null,null,{...repeat,label:'C07'},{...brake,label:'C08'}];
const rows=[];let spent=0n;
for(const [i,hash] of hashes.entries()){
  const expected=record.transactions[i];
  const tx=await rpc.rpc('eth_getTransactionByHash',[hash]);
  const receipt=await rpc.rpc('eth_getTransactionReceipt',[hash]);
  assert.ok(tx&&receipt,'Missing transaction or receipt '+hash);
  assert.equal(receipt.status,'0x1',hash);
  for(const key of ['to','data','value','nonce'])
    assert.equal((key==='data'?tx.input:tx[key]).toLowerCase(),expected.unsignedTransaction[key].toLowerCase(),key+' differs for '+hash);
  assert.equal(tx.from.toLowerCase(),owner);
  assert.equal(BigInt(tx.gas),BigInt(expected.unsignedTransaction.gas));
  const fee=BigInt(receipt.gasUsed)*BigInt(receipt.effectiveGasPrice)+BigInt(receipt.l1Fee??0);
  const cost=BigInt(tx.value)+fee;spent+=cost;
  const row={label:expected.label,hash,block:Number(BigInt(receipt.blockNumber)),gasUsed:Number(BigInt(receipt.gasUsed)),
    effectiveGasPriceWei:String(BigInt(receipt.effectiveGasPrice)),valueWei:String(BigInt(tx.value)),costWei:String(cost),
    explorer:'https://www.okx.com/web3/explorer/xlayer/tx/'+hash};
  const circuit=circuits[i];
  if(circuit){
    const subject='0xc11215e417669c143c8a07aeb778034c0a0a85ebdf305d64a629b19a7a9ce031'; // keccak256('TapedOut(uint256,address,uint32,uint32)')
    const events=receipt.logs.filter(l=>l.address.toLowerCase()===cpu&&l.topics[0]===subject);
    assert.equal(events.length,1,'Expected one TapedOut event');
    const id=BigInt(events[0].topics[1]).toString();
    const owned=await rpc.call(cpu,'0x6352211e'+word(id).slice(2),receipt.blockNumber);
    assert.equal('0x'+owned.slice(-40),owner,'Circuit owner differs');
    const metadata=await rpc.metadata(cpu,id,receipt.blockNumber);
    for(const key of Object.keys(metadata))assert.equal(metadata[key],circuit[key],circuit.label+' '+key);
    let vectors=0;
    for(let pins=0;pins<1<<circuit.nIn;pins++)for(let old=0;old<1<<circuit.nState;old++){
      const input=pack(Array.from({length:circuit.nIn},(_,b)=>(pins>>b)&1));
      const state=pack(Array.from({length:circuit.nState},(_,b)=>(old>>b)&1));
      assert.deepEqual(await rpc.run(cpu,id,circuit,input,state,receipt.blockNumber),evaluate(circuit,input,state));vectors++;
    }
    Object.assign(row,{circuit:circuit.label,circuitId:id,netlistKeccak256:expected.netlistKeccak256,
      dimensions:[circuit.nIn,circuit.nOut,circuit.nState,circuit.gateCount],vectors});
  }
  rows.push(row);
}
const latest=await rpc.rpc('eth_blockNumber');
const bal=(kind)=>rpc.call(tokens,'0x00fdd58e'+word(BigInt(owner)).slice(2)+word(kind).slice(2),latest).then(BigInt);
const [nand,latch]=[await bal(0),await bal(1)];
assert.equal(nand,6n,'Expected six reserved NAND');assert.equal(latch,0n,'Expected zero LATCH');
const balance=BigInt(await rpc.rpc('eth_getBalance',[owner,latest]));
assert.ok(spent<=BigInt(record.maximumWei),'Spend exceeds approved ceiling');
assert.equal(BigInt(record.balanceWei)-spent,balance,'Balance does not reconcile with receipts');
console.log(JSON.stringify({stage:'C07 + C08',chainId:196,verifiedAtBlock:Number(BigInt(latest)),transactions:rows,
  actualSpendWei:String(spent),approvedMaximumWei:record.maximumWei,remainingBalanceWei:String(balance),
  inventory:{nand:String(nand),latch:String(latch)},circuitIds:Object.fromEntries(rows.filter(r=>r.circuit).map(r=>[r.circuit,r.circuitId]))},null,2));
