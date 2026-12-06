// Fault-injection tests for the Stage 2 executor on a localhost mainnet fork.
// Usage: node protocol/test-stage-two-fork.mjs <anvil port>
// Scenarios: approval binding, foreign registration before minting, an
// unexpected ID from a same-block foreign registration, a lost transaction
// response, and partial execution resumed later. Every scenario ends with the
// Stage 2 verifier. The fork is reverted between scenarios.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {flagshipPrimitives} from './flagship.mjs';
import {CPU,TRANSISTORS,OWNER,checkApproval,tapeData} from './stage-two.mjs';
import {TapeRpc} from './rpc.mjs';

const port=process.argv[2];
assert.match(port??'',/^\d{4,5}$/);
const url='http://127.0.0.1:'+port;
const rpc=new TapeRpc(url);
assert.match(await rpc.rpc('web3_clientVersion'),/^anvil\//i);
const dir=mkdtempSync(join(tmpdir(),'stage2-'));
const env={...process.env,NWETA_STAGE_RPC:url,NWETA_RPC_TIMEOUT_MS:'120000'};
const node=(script,args,extra={})=>spawnSync('node',[script,...args],{env:{...env,...extra},encoding:'utf8'});
const stage=(args,extra)=>node('protocol/stage-two.mjs',args,extra);
const verify=(record,log)=>{const r=node('protocol/verify-stage-two.mjs',['--record',record,'--log',log]);
  assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);};
const foreign='0x000000000000000000000000000000000000f0f0';
const hex=v=>'0x'+BigInt(v).toString(16);
const word=v=>BigInt(v).toString(16).padStart(64,'0');
const counter=async()=>BigInt(await rpc.rpc('eth_call',[{to:CPU,data:'0x61b8ce8c'},'latest']));
const nand=async()=>BigInt(await rpc.rpc('eth_call',[{to:TRANSISTORS,data:'0x00fdd58e'+word(OWNER)+word(0)},'latest']));
const wait=async h=>{for(let i=0;i<40;i++){const r=await rpc.rpc('eth_getTransactionReceipt',[h]);if(r)return r;await new Promise(r=>setTimeout(r,250));}throw Error('no receipt');};
async function foreignRegistration({mine=true}={}){
  // A third party registers an unrelated circuit, consuming the next processor ID.
  const c=flagshipPrimitives().repeat;
  const send=tx=>rpc.rpc('eth_sendTransaction',[{from:foreign,maxFeePerGas:hex(2_000_000_000n),maxPriorityFeePerGas:hex(1_000_000_000n),gas:hex(800_000),...tx}]);
  await rpc.rpc('anvil_setAutomine',[true]);
  await wait(await send({to:TRANSISTORS,data:'0x1b2ef1ca'+word(0)+word(6),value:hex(6n*10n**14n+66n*10n**13n)}));
  if(!mine)await rpc.rpc('anvil_setAutomine',[false]);
  const h=await send({to:CPU,data:tapeData(c),value:hex(13n*10n**14n)});
  if(mine)await wait(h);
  return h;
}
assert.equal(BigInt(await rpc.rpc('eth_getTransactionCount',[OWNER,'latest'])),5n,'Fork is not clean; restart Anvil');
let snapshot=await rpc.rpc('evm_snapshot');
// Each scenario reverts at its start; a failure reverts before exiting.
process.on('uncaughtException',async e=>{try{await rpc.rpc('evm_revert',[snapshot]);}finally{console.error(e);process.exit(1);}});
async function scenario(name,body){
  await rpc.rpc('evm_revert',[snapshot]);snapshot=await rpc.rpc('evm_snapshot');
  await rpc.rpc('anvil_setAutomine',[true]);
  for(const a of [OWNER,foreign])await rpc.rpc('anvil_impersonateAccount',[a]);
  await rpc.rpc('anvil_setBalance',[foreign,hex(10n**18n)]);
  const log=join(dir,name+'.log');
  const start=await counter();
  await body(log,start);
  console.log('PASS',name);
}
const results={};

// 1. Approval binding: mainnet execution refuses without, or against an older, approval.
{
  const r=spawnSync('node',['protocol/stage-two.mjs','execute'],{env:{...process.env,NWETA_STAGE_RPC:''},encoding:'utf8'});
  assert.notEqual(r.status,0);assert.match(r.stderr,/No owner approval file|not authorized/);
  const {writeFileSync}=await import('node:fs');
  const stale=join(dir,'approval.json');
  writeFileSync(stale,JSON.stringify({commit:'45321474ba25fdc5570857e4947576646c2c56ef',record:'docs/xlayer-stage-two.json',recordSha256:'0',maximumWei:'35705017050000000'}));
  assert.throws(()=>checkApproval('docs/xlayer-stage-two.json',stale),/differs from the approved commit/);
  console.log('PASS approval binding');
}

// 2. Partial execution, then resume: the mint is never repeated.
await scenario('partial',async (log,start)=>{
  let r=stage(['execute','--log',log,'--max-steps','2']);assert.equal(r.status,0,r.stderr);
  assert.equal(await counter(),start+1n);assert.equal(await nand(),303n-116n);
  r=stage(['execute','--log',log]);assert.equal(r.status,0,r.stderr);
  const v=verify('docs/xlayer-stage-two.json',log);
  assert.equal(v.transactions.filter(t=>t.label.startsWith('Mint')).length,1);
  assert.deepEqual(v.circuitIds,{sumBlock:'40',sum:'41',compare:'42',root:'43',repeat:'38',brake:'39'});
  results.partial=v;
});

// 3. Lost response after broadcast: reconciliation finds the transaction by nonce.
await scenario('lost-response',async (log,start)=>{
  let r=stage(['execute','--log',log],{NWETA_TEST_DROP_RESPONSE:'Register sum'});
  assert.notEqual(r.status,0);assert.match(r.stderr,/response dropped/);
  assert.equal(await counter(),start+2n,'The dropped registration did land');
  r=stage(['execute','--log',log]);assert.equal(r.status,0,r.stderr);
  const v=verify('docs/xlayer-stage-two.json',log);
  assert.equal(await counter(),start+4n,'No registration was repeated');
  assert.equal(v.transactions.length,5);
});

// 4. Foreign registration before minting: stop before any spend, then regenerate.
await scenario('foreign-before-mint',async (log,start)=>{
  await foreignRegistration();
  let r=stage(['execute','--log',log]);
  assert.notEqual(r.status,0);assert.match(r.stderr,/counter no longer predicts/);
  assert.equal(await nand(),6n,'Nothing was minted');
  const out=join(dir,'remaining-foreign.json');
  r=stage(['regenerate','--log',log,'--out',out]);assert.equal(r.status,0,r.stderr);
  const plan=JSON.parse(r.stdout);assert.deepEqual(plan.ids,[null,'41','42','43','44']);
  assert.equal(plan.maximumWei,'35705017050000000','Ceiling preserved');
  r=stage(['execute','--record',out,'--log',log]);assert.equal(r.status,0,r.stderr);
  const v=verify(out,log);
  assert.deepEqual(v.circuitIds,{sumBlock:'41',sum:'42',compare:'43',root:'44',repeat:'38',brake:'39'});
});

// 5. Same-block foreign registration takes the predicted ID after preflight.
await scenario('unexpected-id',async (log,start)=>{
  let r=stage(['execute','--log',log,'--max-steps','1']);assert.equal(r.status,0,r.stderr); // mint only
  await foreignRegistration({mine:false}); // pending, higher tip, ahead of the sum block
  r=stage(['execute','--log',log,'--max-steps','1']);
  await rpc.rpc('anvil_setAutomine',[true]);
  assert.notEqual(r.status,0);assert.match(r.stderr,/differs from predicted 40/);
  const state=JSON.parse(stage(['reconcile','--log',log]).stdout);
  assert.equal(state.mismatched,true);assert.equal(state.ids.sumBlock,'41');
  assert.equal(await nand(),303n-116n,'Mint and the sum block are kept');
  r=stage(['execute','--log',log]);assert.notEqual(r.status,0,'Original record must not continue');
  const out=join(dir,'remaining-race.json');
  r=stage(['regenerate','--log',log,'--out',out]);assert.equal(r.status,0,r.stderr);
  assert.deepEqual(JSON.parse(r.stdout).ids,[null,'41','42','43','44']);
  r=stage(['execute','--record',out,'--log',log]);assert.equal(r.status,0,r.stderr);
  const v=verify(out,log);
  assert.equal(v.transactions.length,5);
  assert.deepEqual(v.circuitIds,{sumBlock:'41',sum:'42',compare:'43',root:'44',repeat:'38',brake:'39'});
});
await rpc.rpc('evm_revert',[snapshot]);
console.log(JSON.stringify({passed:6,happyPathSpendWei:results.partial.actualSpendWei,happyPathTransactions:results.partial.transactions.map(t=>({label:t.label,gasUsed:t.gasUsed,costWei:t.costWei,circuitId:t.circuitId??null}))},null,2));
