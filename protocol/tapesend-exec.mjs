// Owner-side executor for the reviewed TapeSend notification proposal (docs/tapesend-proposal.json).
// Each step is one public TAP-10 message sent by the deployer, the holder of circuit 43, as circuit 43's opened container,
// to the agreement account's endpoint. cast signs at its own keystore password prompt; nothing here reads a key or password.
// No circuit, container or ownership changes; no value is ever sent; nothing touches the agreement account or settlement.
//   node protocol/tapesend-exec.mjs status
//   node protocol/tapesend-exec.mjs step <n> [--dry-run] [--account nweta-xlayer-mainnet]
//   node protocol/tapesend-exec.mjs verify
// Before every signature: proposal, module and executor bound to the reviewed commit by SHA-256 in the owner's approval;
// the hub implementation and its runtime code hash checked on two independent operators (TapeSend is disabled otherwise);
// circuit 43 held by the deployer and its container opened; on-chain inbox digests decide which step is next, so a delivered
// message is never resent even without the journal; no signed transaction may be pending (pending nonce = latest nonce),
// and every signature uses the latest nonce, so at most one of two competing signatures can ever mine;
// calldata equals the proposal byte for byte; value 0; gas = min(1.2 x estimate, step limit); fee ceilings enforced.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync,execFileSync} from 'node:child_process';
import {readFileSync,appendFileSync,existsSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {TAPESEND,checkGate,digestOf,readInbox,endpointOf,inboxEntries} from '../frontend/lib/tapesend.ts';

const PROPOSAL=process.env.NWETA_TAPESEND_PROPOSAL??'docs/tapesend-proposal.json';
const APPROVAL=process.env.NWETA_TAPESEND_APPROVAL??'docs/tapesend-approval.json';
const LOG=process.env.NWETA_TAPESEND_LOG??'docs/tapesend-submissions.log';
const MODULE=process.env.NWETA_TAPESEND_MODULE??'frontend/lib/tapesend.ts';
const RPC=process.env.NWETA_TAPESEND_RPC??'https://rpc.xlayer.tech';
const SECOND=process.env.NWETA_TAPESEND_SECOND_RPC??'https://xlayer.drpc.org';
const OWNER='0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710';
const ORACLE='0x420000000000000000000000000000000000000f',MAX_FEE=50_000_000n,PRIORITY=1n;
const lc=a=>String(a).toLowerCase();
const shaFile=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
async function rpc(method,params=[]){
  for(let i=0;;i++){
    try{const r=await fetch(RPC,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(20000)});
      const j=await r.json();if(j.error)throw Object.assign(Error(j.error.message),{rpc:true,data:j.error.data});return j.result;}
    catch(e){if(e.rpc||i>=3||method==='eth_sendRawTransaction')throw e;await delay(1500*(i+1));}
  }
}
const cast=(...a)=>execFileSync('cast',a.map(String),{encoding:'utf8',maxBuffer:8*1024*1024}).trim();
const call=(to,sig,...args)=>cast('call',to,sig,...args,'--rpc-url',RPC);
const num=v=>BigInt(String(v).split(/\s/)[0]);
const rows=()=>existsSync(LOG)?readFileSync(LOG,'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l)):[];
const journal=e=>appendFileSync(LOG,JSON.stringify({at:new Date().toISOString(),...e})+'\n');
const spentWei=()=>rows().filter(r=>r.event==='mined').reduce((a,r)=>a+BigInt(r.costWei),0n);

async function forkOwner(){
  if(!process.env.NWETA_TAPESEND_FORK_OWNER)return OWNER;
  assert.match(await rpc('web3_clientVersion'),/^anvil\//i,'NWETA_TAPESEND_FORK_OWNER is allowed on a local Anvil fork only');
  assert.match(RPC,/^http:\/\/127\.0\.0\.1:\d+$/,'Fork owner override requires a localhost RPC');
  return process.env.NWETA_TAPESEND_FORK_OWNER;
}

export function loadBound(){
  assert.ok(existsSync(APPROVAL),'No owner approval record ('+APPROVAL+'). Nothing can be signed before the owner approves this exact proposal.');
  const approval=JSON.parse(readFileSync(APPROVAL,'utf8')),proposal=JSON.parse(readFileSync(PROPOSAL,'utf8'));
  assert.match(approval.commit??'',/^[0-9a-f]{40}$/,'Approval must name the reviewed commit');
  const atCommit=p=>createHash('sha256').update(execFileSync('git',['show',approval.commit+':'+p])).digest('hex');
  for(const [canonical,file,field] of [['docs/tapesend-proposal.json',PROPOSAL,'proposalSha256'],['frontend/lib/tapesend.ts',MODULE,'moduleSha256'],['protocol/tapesend-exec.mjs','protocol/tapesend-exec.mjs','executorSha256']]){
    assert.equal(atCommit(canonical),approval[field],canonical+' at the approved commit differs from the approval');
    assert.equal(shaFile(file),approval[field],file+' differs from the approved commit');
  }
  assert.equal(String(approval.maximumTotalWei),String(proposal.totals.maximumTotalWei),'Approved maximum differs from the proposal');
  assert.equal(lc(proposal.hub),lc(TAPESEND.hub));assert.equal(lc(proposal.acceptedImplementation),lc(TAPESEND.acceptedImplementation));
  assert.equal(proposal.acceptedCodeHash,TAPESEND.acceptedCodeHash);
  for(const s of proposal.steps){
    assert.equal(s.value??'0','0','No step may send value');
    assert.equal(digestOf(s.payload),s.digest,'Step '+s.step+' digest does not match its payload');
    assert.equal(s.to,endpointOf(TAPESEND.account),'Step '+s.step+' is not addressed to the agreement endpoint');
    assert.equal(lc(cast('calldata','send(address,uint256,bytes32,bytes32,bytes)',TAPESEND.processor,'43',s.to,'0x'+'0'.repeat(64),s.payload)),lc(s.data),'Step '+s.step+' calldata differs');
  }
  return {approval,proposal};
}

async function gate(){
  const g=await checkGate([RPC,SECOND]);
  assert.ok(g.ok,g.reason??'TapeSend disabled');
  return g;
}

/** On-chain truth: which proposal digests the container has already delivered to the endpoint. */
async function progress(b){
  const to=endpointOf(TAPESEND.account);
  const entries=await inboxEntries(RPC,to);
  const delivered=new Map();
  for(const e of entries)if(lc(e.from)===lc(TAPESEND.container))delivered.set(lc(e.digest),(delivered.get(lc(e.digest))??0)+1);
  const done={};for(const s of b.proposal.steps)done[s.step]=delivered.get(lc(s.digest))??0;
  const next=b.proposal.steps.find(s=>!done[s.step])?.step??null;
  return {endpoint:to,inboxCount:String(entries.length),done,next};
}

async function environment(owner){
  assert.equal(lc(call(TAPESEND.processor,'ownerOf(uint256)(address)','43')),lc(owner),'Circuit 43 is not held by the signer');
  assert.equal(lc(call(TAPESEND.hub,'accountOf(address,uint256)(address)',TAPESEND.processor,'43')),lc(TAPESEND.container),'Container differs');
  assert.equal(call(TAPESEND.hub,'endpointOf(address)(bytes32)',TAPESEND.account),endpointOf(TAPESEND.account),'Endpoint encoding differs from the hub');
  const latest=BigInt(await rpc('eth_getTransactionCount',[owner,'latest'])),pending=BigInt(await rpc('eth_getTransactionCount',[owner,'pending']));
  return {latest,pending};
}

async function fees(gas,size){
  const block=await rpc('eth_getBlockByNumber',['latest',false]);
  return {base:BigInt(block.baseFeePerGas??0),l1:num(call(ORACLE,'getL1FeeUpperBound(uint256)(uint256)',size+256)),op:num(call(ORACLE,'getOperatorFee(uint256)(uint256)',gas))};
}

async function step(n,{dryRun,account}){
  const owner=await forkOwner(),b=loadBound();
  const s=b.proposal.steps.find(x=>x.step===n);assert.ok(s,'No step '+n);
  await gate();
  const env=await environment(owner);
  assert.equal(env.pending,env.latest,'Unresolved signed transaction: pending nonce '+env.pending+' > latest '+env.latest+'. Wait for it to mine or drop; do not sign again.');
  const p=await progress(b);
  if(p.next===null)throw Error('All '+b.proposal.steps.length+' steps are already complete');
  if(p.done[n])throw Error('Step '+n+' is already delivered on chain; next step is '+p.next);
  assert.equal(p.next,n,'Out of order: next step is '+p.next);
  const estimate=BigInt(await rpc('eth_estimateGas',[{from:owner,to:TAPESEND.hub,data:s.data,value:'0x0'}]));
  let gas=(estimate*120n+99n)/100n;if(gas>BigInt(s.gasLimit))gas=BigInt(s.gasLimit);
  assert.ok(gas*10n>=estimate*11n,`estimate ${estimate} leaves under 10 % headroom below the step limit ${s.gasLimit}`);
  const f=await fees(gas,(s.data.length-2)/2);
  assert.ok(f.base+PRIORITY<=MAX_FEE,'Base fee '+f.base+' + 1 exceeds 0.05 gwei: wait');
  const ceiling=gas*MAX_FEE+f.l1+f.op,spent=spentWei();
  assert.ok(ceiling<=BigInt(s.maximumWei),`ceiling ${ceiling} exceeds the step maximum ${s.maximumWei}`);
  assert.ok(spent+ceiling<=BigInt(b.approval.maximumTotalWei),'The approved maximum total would be exceeded');
  const balance=BigInt(await rpc('eth_getBalance',[owner,'latest']));assert.ok(balance>=ceiling,`Balance ${balance} is below this step ceiling ${ceiling}`);
  console.log(JSON.stringify({step:n,subject:s.subject,source:s.sourceTx,to:s.to,digest:s.digest,payloadBytes:(s.payload.length-2)/2,nonce:String(env.latest),gas:String(gas),
    estimate:String(estimate),ceilingWei:String(ceiling),stepMaximumWei:s.maximumWei,spentWei:String(spent),approvedMaximumWei:String(b.approval.maximumTotalWei),balanceWei:String(balance)},null,2));
  if(dryRun){console.log('Dry run: nothing signed.');return;}
  const signer=process.env.NWETA_TAPESEND_FORK_OWNER?['--private-key',process.env.NWETA_TAPESEND_FORK_KEY]:['--account',account];
  if(process.env.NWETA_TAPESEND_FORK_OWNER)assert.ok(process.env.NWETA_TAPESEND_FORK_KEY,'Fork key required with the fork owner');
  const signed=spawnSync('cast',['mktx',...signer,'--from',owner,'--chain','196','--rpc-url',RPC,'--nonce',String(env.latest),'--gas-limit',String(gas),
    '--gas-price',String(MAX_FEE),'--priority-gas-price','1','--value','0',TAPESEND.hub,s.data],{stdio:['inherit','pipe','inherit'],encoding:'utf8'});
  const raw=String(signed.stdout??'').match(/0x02[0-9a-fA-F]+/)?.[0];
  if(signed.status!==0||!raw){console.error('cast did not return a signed transaction; nothing was broadcast.');process.exitCode=1;return;}
  const d=JSON.parse(execFileSync('cast',['decode-transaction',raw],{encoding:'utf8'}));const t=typeof d==='string'?JSON.parse(d):d;
  const k=cast('keccak',raw),v=x=>BigInt(x??0);
  assert.equal(lc(t.hash),lc(k));assert.equal(v(t.chainId),196n);assert.equal(t.type,'0x2');assert.equal(lc(t.to),lc(TAPESEND.hub));assert.equal(lc(t.input),lc(s.data));
  assert.equal(v(t.value),0n);assert.equal(v(t.nonce),env.latest);assert.equal(v(t.gas),gas);assert.equal(v(t.maxFeePerGas),MAX_FEE);assert.equal(v(t.maxPriorityFeePerGas),PRIORITY);
  assert.equal((t.accessList??[]).length,0);assert.equal(lc(t.from??t.signer),lc(owner),'Signed by another key');
  journal({event:'signed',step:n,hash:k,from:owner,nonce:String(env.latest),digest:s.digest,ceilingWei:String(ceiling)});
  if(process.env.NWETA_TAPESEND_FAULT==='after-sign'){console.error('FAULT after-sign (fork rehearsal): not broadcast.');process.exitCode=3;return;}
  try{await rpc('eth_sendRawTransaction',[raw]);}
  catch(e){journal({event:'unknown',step:n,hash:k,reason:String(e.message).slice(0,200)});
    console.error('Broadcast outcome unknown for '+k+'. Run status: the nonce and the inbox digest decide; the same nonce makes a duplicate impossible.');process.exitCode=1;return;}
  if(process.env.NWETA_TAPESEND_FAULT==='after-broadcast'){console.error('FAULT after-broadcast (fork rehearsal): exiting before the receipt.');process.exitCode=3;return;}
  console.error('Broadcast '+k+'; waiting for the receipt…');
  let r=null;for(let i=0;i<180&&!r;i++){r=await rpc('eth_getTransactionReceipt',[k]).catch(()=>null);if(!r)await delay(2000);}
  if(!r){console.error('No receipt yet for '+k+'. Run status later; do not sign again while it is pending.');process.exitCode=1;return;}
  const cost=BigInt(r.gasUsed)*BigInt(r.effectiveGasPrice)+BigInt(r.l1Fee??0)+BigInt(r.operatorFee??0);
  journal({event:'mined',ok:r.status==='0x1',step:n,hash:k,block:Number(BigInt(r.blockNumber)),gasUsed:String(BigInt(r.gasUsed)),costWei:String(cost)});
  assert.equal(r.status,'0x1','The transaction reverted');
  assert.ok(cost<=BigInt(s.maximumWei),'Actual cost exceeds the step maximum');
  const after=await progress(b);assert.equal(after.done[n],1,'Step '+n+' is not reflected exactly once on chain');
  console.log(JSON.stringify({step:n,hash:k,block:Number(BigInt(r.blockNumber)),gasUsed:String(BigInt(r.gasUsed)),costWei:String(cost),next:after.next,explorer:'https://www.okx.com/web3/explorer/xlayer/tx/'+k},null,2));
}

async function verify(){
  const b=loadBound(),p=await progress(b);
  assert.ok(p.next===null,'Delivery incomplete; next step '+p.next);
  const g=await gate();
  const messages=await readInbox(RPC);
  const rowsOut=b.proposal.steps.map(s=>{
    const m=messages.filter(x=>x.digest===s.digest&&x.fromNweta);
    assert.equal(m.length,1,'Step '+s.step+' delivered '+m.length+' times');
    assert.ok(m[0].verified,'Step '+s.step+' payload does not match the stored digest');
    assert.equal(m[0].kind,'public');assert.equal(m[0].notice?.subject,s.subject);
    return {step:s.step,inboxIndex:m[0].index,tx:m[0].txHash,block:m[0].blockNumber,digest:s.digest,subject:s.subject,verified:true};
  });
  const outbox=num(call(TAPESEND.hub,'outboxCount(address)(uint256)',TAPESEND.container));
  const result={verified:true,endpoint:p.endpoint,sender:TAPESEND.container,outboxCount:String(outbox),gate:g.reports,messages:rowsOut};
  console.log(JSON.stringify(result,null,2));
  return result;
}

async function status(){
  const owner=await forkOwner(),b=loadBound(),g=await checkGate([RPC,SECOND]),env=await environment(owner),p=await progress(b);
  console.log(JSON.stringify({owner,gate:g,nonce:String(env.latest),pendingNonce:String(env.pending),balanceWei:String(BigInt(await rpc('eth_getBalance',[owner,'latest']))),
    approvedMaximumWei:String(b.approval.maximumTotalWei),spentWei:String(spentWei()),progress:p},null,2));
}

if(process.argv[1]?.replace(/\\/g,'/').endsWith('protocol/tapesend-exec.mjs')){
  const [cmd,arg,...rest]=process.argv.slice(2),all=[arg,...rest];
  const account=all.includes('--account')?all[all.indexOf('--account')+1]:'nweta-xlayer-mainnet';
  try{
    if(cmd==='status')await status();
    else if(cmd==='step')await step(Number(arg),{dryRun:all.includes('--dry-run'),account});
    else if(cmd==='verify')await verify();
    else throw Error('Usage: status | step <n> [--dry-run] [--account name] | verify');
  }catch(e){console.error('STOPPED: '+e.message);process.exitCode=1;}
}
