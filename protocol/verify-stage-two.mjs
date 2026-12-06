// Read-only verification of executed d8 Stage 2 from receipts.
// Usage: node protocol/verify-stage-two.mjs [--record R] [--log L]
// Rebuilds every row's status from the chain (journal hashes are hints only),
// then checks fields, fees, IDs, ownership, exact bytes, vectors, inventory and balance.
import assert from 'node:assert/strict';
import {Chain,OWNER,loadRecord,reconcile,stageRpc} from './stage-two.mjs';

const args=process.argv.slice(2);
const opt=k=>{const i=args.indexOf('--'+k);return i<0?undefined:args[i+1];};
const loaded=loadRecord(opt('record')??'docs/xlayer-stage-two.json');
const {rpc}=stageRpc();
const chain=new Chain(rpc);
const state=await reconcile(chain,loaded,opt('log')??'docs/stage-two-submissions.log');
assert.equal(state.next,null,'Stage 2 is incomplete; row '+state.next+' is open');
assert.equal(state.mismatched,false,'A registration has an unexpected ID');
const rows=state.rows;
const spent=rows.reduce((t,r)=>t+BigInt(r.costWei),0n);
assert.ok(spent<=BigInt(loaded.record.maximumWei),'Spend exceeds the approved ceiling');
const first=rows[0].block,last=rows.at(-1).block;
const ours=new Set(rows.map(r=>r.hash));
// Balance reconciliation over the execution window, excluding nothing: any other
// owner transaction or incoming transfer in the window is reported, not hidden.
let otherDelta=0n;
for(let b=first;b<=last;b++){
  const block=await chain.r('eth_getBlockByNumber',['0x'+b.toString(16),true]);
  for(const t of block.transactions){
    if(ours.has(t.hash))continue;
    if(t.from.toLowerCase()===OWNER||t.to?.toLowerCase()===OWNER)otherDelta+=1n;
  }
}
assert.equal(otherDelta,0n,'Other deployer transactions occurred during Stage 2; reconcile manually');
const before=await chain.balance('0x'+(first-1).toString(16)),after=await chain.balance('0x'+last.toString(16));
assert.equal(before-spent,after,'Balance does not reconcile with receipts');
assert.equal(await chain.balanceOf(0),6n,'Expected six reserved NAND');
assert.equal(await chain.balanceOf(1),0n,'Expected zero LATCH');
const latest=Number(BigInt(await chain.r('eth_blockNumber')));
console.log(JSON.stringify({stage:'d8 Stage 2',chainId:196,verifiedAtBlock:latest,record:loaded.path,recordSha256:loaded.sha256,
  transactions:rows.map(r=>({...r,explorer:'https://www.okx.com/web3/explorer/xlayer/tx/'+r.hash})),
  circuitIds:{...state.ids,repeat:'38',brake:'39'},actualSpendWei:String(spent),approvedMaximumWei:loaded.record.maximumWei,
  balanceBeforeWei:String(before),remainingBalanceWei:String(await chain.balance()),inventory:{nand:'6',latch:'0'}},null,2));
