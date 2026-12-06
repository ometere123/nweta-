// Owner-side executor for the approved Proposal B record (docs/proposal-b-plan.json).
// It signs only the owner's eight steps (1, 3, 9, 11, 12, 13, 14, 15), one per invocation, with the deployer
// keystore at cast's own password prompt. Agent steps go through @nweta/signer; the approver signs in the app.
//   node protocol/proposal-b.mjs status
//   node protocol/proposal-b.mjs owner <step> [--dry-run] [--account nweta-xlayer-mainnet]
//   node protocol/proposal-b.mjs approval-request      (after step 9: the exact step 10/11 intent)
//   node protocol/proposal-b.mjs reconcile
// Every owner transaction: record and approval bound by SHA-256; latest == pending nonce; base fee + 1 <= 0.05 gwei;
// oracle L1/operator fee bounds readable and added to the ceiling; step and cumulative role ceilings; the exact
// expected decision by eth_call; gas = ceil(1.2 x estimate) <= step gas limit; the signed bytes are decoded and
// compared field by field; the hash is journaled before a single broadcast; a lost response is resolved by hash.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync,execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,appendFileSync,existsSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {encodeExecute} from './intent.mjs';
import {inspectAgreement} from './agreement.mjs';

const RECORD='docs/proposal-b-plan.json',APPROVAL='docs/proposal-b-approval.json',LOG='docs/proposal-b-submissions.log',INTENT='docs/proposal-b-intent.json';
const RPC=process.env.NWETA_PROPOSAL_B_RPC??'https://rpc.xlayer.tech';
const ORACLE='0x420000000000000000000000000000000000000f';
const TOPIC={decision:'0x9f29c5028480e7b711bf3ceea4d39ba0cfd6db58c21240fd9605e54f863b43e1',proof:'0xe8c9ae319300e9c89a3c1ad8dbfdebdc61f2ef74ce63eabbe587fea59e4360cf',
  approved:'0x6fb7fd1eda743aa3eb32c69f3b8cf14a5aeadf26db51057a7c5c78ba10eac8a4',reset:'0x7c928baa186c9df3850ae70076e8d5986989fec5194a48acef808ea4071fc6cd'};
const OWNER_STEPS={1:{kind:'fund',amount:500000},3:{kind:'pay',amount:20000,paid:true},9:{kind:'pay',amount:150000,paid:false},
  11:{kind:'approved',amount:150000,paid:true},12:{kind:'pay',amount:210000,paid:false,latch:true},13:{kind:'pay',amount:10000,paid:false},
  14:{kind:'reset'},15:{kind:'pay',amount:10000,paid:true}};
const ORDER=[1,3,9,11,12,13,14,15];
const MAX_FEE=50_000_000n,PRIORITY=1n;

const lc=a=>String(a).toLowerCase();
const sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
async function rpc(method,params=[]){
  for(let i=0;;i++){
    try{const r=await fetch(RPC,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(20000)});
      const j=await r.json();if(j.error)throw Object.assign(Error(j.error.message),{rpc:true});return j.result;}
    catch(e){if(e.rpc||i>=3||method==='eth_sendRawTransaction')throw e;await delay(1500*(i+1));}
  }
}
const word=v=>BigInt(v).toString(16).padStart(64,'0'),addrWord=a=>lc(a).slice(2).padStart(64,'0');
const journalRows=()=>existsSync(LOG)?readFileSync(LOG,'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l)):[];
const journal=e=>appendFileSync(LOG,JSON.stringify({at:new Date().toISOString(),...e})+'\n');

export function loadBound(){
  const record=JSON.parse(readFileSync(RECORD,'utf8')),approval=JSON.parse(readFileSync(APPROVAL,'utf8'));
  assert.equal(sha(RECORD),approval.recordSha256,'The record differs from the approved SHA-256');
  assert.equal(execFileSync('git',['show',approval.commit+':'+RECORD]).toString(),readFileSync(RECORD,'utf8').replace(/\r\n/g,'\n'),'The record differs from the approved commit');
  assert.equal(record.chainId,196);assert.equal(lc(record.account),lc(approval.account));assert.equal(record.terms,approval.terms);
  for(const r of ['owner','agent','approver'])assert.equal(record.roles[r].gasCeilingWei,approval.ceilingsWei[r],r+' ceiling differs from the approval');
  return {record,approval};
}

/** Steps already completed according to the journal (mined and checked). */
export function completed(){const done=new Map();for(const e of journalRows())if(e.event==='mined'&&e.ok)done.set(e.step,e);return done;}

async function fees(gas,dataBytes){
  const call=d=>rpc('eth_call',[{to:ORACLE,data:d},'latest']);
  const l1=BigInt(await call('0xf1c7a58b'+word(dataBytes+120)));
  const op=BigInt(await call('0x275aedd2'+word(gas)));
  const base=BigInt((await rpc('eth_getBlockByNumber',['latest',false])).baseFeePerGas);
  return {l1,op,base};
}

async function build(record,step,done){
  const s=OWNER_STEPS[step],row=record.steps.find(r=>r.n===step);assert.ok(s&&row&&row.actor==='owner','Not an owner step: '+step);
  const idx=ORDER.indexOf(step);
  for(const prior of ORDER.slice(0,idx))assert.ok(done.has(prior),'Owner step '+prior+' must be completed first');
  assert.ok(!done.has(step),'Step '+step+' is already completed');
  const acct=record.account,owner=record.roles.owner.address,payout=record.roles.payout.address;
  const st=await inspectAgreement(acct,{rpcUrl:RPC});
  assert.equal(lc(st.owner),lc(owner));assert.equal(st.terms,record.terms);assert.equal(st.taskScope,record.taskScope);
  assert.ok(!st.revoked&&!st.closed,'The agreement is revoked or closed');
  if(step>=3)assert.ok(st.accepted,'The agent has not accepted (step 2)');
  if(step>=9)assert.equal(st.agentSpent,'40000','Agent steps 4 and 5 (0.04 USDC) must be complete before step 9');
  if(step===13)assert.equal(st.ownerBrake,'latched','Step 13 requires the brake latched by step 12');
  if(step===15)assert.equal(st.ownerBrake,'released','Step 15 requires the brake reset by step 14');
  if(step!==13&&step!==14)assert.equal(st.ownerBrake,'released','The owner brake is latched');
  const head=await rpc('eth_getBlockByNumber',['latest',false]);
  assert.ok(BigInt(head.timestamp)<BigInt(record.termsValues.ends)-600n&&BigInt(head.timestamp)>=BigInt(record.termsValues.starts),'Outside the terms window');
  let to,data,intent=null,expect;
  if(s.kind==='fund'){to=record.usdc;data='0xa9059cbb'+addrWord(acct)+word(s.amount);expect='0x'+word(1);
    assert.equal(BigInt(await rpc('eth_call',[{to:record.usdc,data:'0x70a08231'+addrWord(acct)},'latest'])),0n,'The account already holds USDC');}
  else if(s.kind==='reset'){to=acct;data='0x193f6495';expect='0x';}
  else{
    to=acct;
    if(s.kind==='approved'){
      assert.ok(existsSync(INTENT),'Run approval-request first');
      const saved=JSON.parse(readFileSync(INTENT,'utf8'));
      assert.equal(saved.amount,s.amount);assert.equal(lc(saved.actor),lc(owner));
      intent={recipient:saved.recipient,amount:saved.amount,nonce:saved.nonce,deadline:saved.deadline,task:saved.task};
    }else{
      const nonce=BigInt(await rpc('eth_call',[{to:acct,data:'0x976ec92b'+addrWord(owner)},head.number]));
      intent={recipient:payout,amount:s.amount,nonce:String(nonce),deadline:String(BigInt(head.timestamp)+300n),task:record.taskScope};
    }
    assert.ok(BigInt(intent.deadline)>BigInt(head.timestamp)+20n,'The intent deadline is too close or passed; rebuild it unsigned');
    data=encodeExecute(intent);expect='0x'+word(s.paid?1:0);
  }
  const sim=await rpc('eth_call',[{from:owner,to,data},'latest']);
  assert.equal(sim,expect,`eth_call returned ${sim}, expected ${expect} for step ${step}`);
  const estimate=BigInt(await rpc('eth_estimateGas',[{from:owner,to,data},'latest']));
  // 1.2 x estimate, capped at the record's step gas limit; the cap must still leave >= 10 % headroom.
  const limit=BigInt(row.gasLimit),wanted=(estimate*12n+9n)/10n,gas=wanted<limit?wanted:limit;
  assert.ok(gas*10n>=estimate*11n,`estimate ${estimate} leaves under 10 % headroom below the step limit ${row.gasLimit}`);
  return {row,to,data,intent,gas,estimate,state:st};
}

async function preflight(record,approval,step,b){
  const owner=record.roles.owner.address;
  const latest=BigInt(await rpc('eth_getTransactionCount',[owner,'latest'])),pending=BigInt(await rpc('eth_getTransactionCount',[owner,'pending']));
  assert.equal(latest,pending,'The owner has a pending transaction');
  const f=await fees(b.gas,(b.data.length-2)/2);
  assert.ok(f.base+PRIORITY<=MAX_FEE,'Base fee '+f.base+' + 1 exceeds 0.05 gwei: wait');
  const ceiling=b.gas*MAX_FEE+f.l1+f.op;
  assert.ok(ceiling<=BigInt(b.row.maximumWei),`fee ceiling ${ceiling} exceeds the step maximum ${b.row.maximumWei}`);
  const spent=[...completed().values()].reduce((a,e)=>a+BigInt(e.costWei),0n);
  assert.ok(spent+ceiling<=BigInt(approval.ceilingsWei.owner),'The owner role ceiling would be exceeded');
  const balance=BigInt(await rpc('eth_getBalance',[owner,'latest']));
  assert.ok(balance>=ceiling,'The owner balance is below this step ceiling');
  return {nonce:latest,ceiling,spent,...f};
}

function decode(raw){
  const out=spawnSync('cast',['decode-transaction',raw],{encoding:'utf8'});
  assert.equal(out.status,0,'cast could not decode the signed transaction');let v=JSON.parse(out.stdout);if(typeof v==='string')v=JSON.parse(v);
  const k=spawnSync('cast',['keccak',raw],{encoding:'utf8'}).stdout.trim();assert.equal(lc(v.hash),lc(k),'Decoded hash differs from keccak(raw)');return v;
}

async function receiptFor(hash){
  for(let i=0;i<180;i++){
    const r=await rpc('eth_getTransactionReceipt',[hash]).catch(()=>null);
    if(r){while(BigInt(await rpc('eth_blockNumber'))<BigInt(r.blockNumber)+2n)await delay(1500);
      const blk=await rpc('eth_getBlockByNumber',[r.blockNumber,false]);assert.equal(blk.hash,r.blockHash,'Receipt is not on the canonical block');return r;}
    await delay(2000);
  }
  return null;
}

async function postcheck(record,step,b,r,before){
  const s=OWNER_STEPS[step],acct=lc(record.account),owner=lc(record.roles.owner.address),payout=record.roles.payout.address;
  assert.equal(r.status,'0x1','The transaction reverted');assert.equal(lc(r.from),owner);
  const cost=BigInt(r.gasUsed)*BigInt(r.effectiveGasPrice)+BigInt(r.l1Fee??0)+BigInt(r.operatorFee??0);
  assert.ok(cost<=BigInt(b.row.maximumWei),'Actual cost exceeds the step maximum');
  const logs=r.logs.filter(l=>lc(l.address)===acct);
  const decisions=logs.filter(l=>l.topics[0]===TOPIC.decision).map(l=>({actor:'0x'+l.topics[2].slice(26),recipient:'0x'+l.topics[3].slice(26),
    amount:Number(BigInt('0x'+l.data.slice(2,66))),paid:BigInt('0x'+l.data.slice(66,130))===1n}));
  const proofs=logs.filter(l=>l.topics[0]===TOPIC.proof).length;
  const out={cost:String(cost),decisions,proofs};
  const usdc=a=>rpc('eth_call',[{to:record.usdc,data:'0x70a08231'+addrWord(a)},r.blockNumber]).then(BigInt);
  const payoutAfter=await usdc(payout);
  if(s.kind==='fund'){assert.equal(await usdc(record.account),500000n,'Account USDC is not 500000');}
  else if(s.kind==='reset'){assert.ok(logs.some(l=>l.topics[0]===TOPIC.reset),'No BrakeReset event');
    assert.equal((await inspectAgreement(record.account,{rpcUrl:RPC})).ownerBrake,'released');}
  else{
    assert.equal(decisions.length,1,'Expected exactly one PaymentDecision');
    const d=decisions[0];assert.equal(lc(d.actor),owner);assert.equal(lc(d.recipient),lc(payout));assert.equal(d.amount,s.amount);assert.equal(d.paid,s.paid);
    assert.equal(payoutAfter-before.payout,s.paid?BigInt(s.amount):0n,'Payout USDC delta differs');
    if(s.latch)assert.equal((await inspectAgreement(record.account,{rpcUrl:RPC})).ownerBrake,'latched','The brake did not latch');
  }
  return out;
}

export async function reconcile(){
  const rows=journalRows(),done=completed();const open=[];
  for(const e of rows.filter(e=>e.event==='signed'))if(!done.has(e.step)&&!rows.some(x=>x.event==='resolved'&&x.hash===e.hash))open.push(e);
  const out=[];
  for(const e of open){
    const r=await rpc('eth_getTransactionReceipt',[e.hash]).catch(()=>null);
    const nonceNow=BigInt(await rpc('eth_getTransactionCount',[e.from,'latest']));
    out.push({step:e.step,hash:e.hash,mined:!!r,status:r?.status??null,nonceUsed:nonceNow>BigInt(e.nonce)});
  }
  return out;
}

async function owner(step,{dryRun,account}){
  const {record,approval}=loadBound();
  const pending=(await reconcile());
  assert.equal(pending.length,0,'Unresolved signed transaction in the journal; run reconcile: '+JSON.stringify(pending));
  const b=await build(record,step,completed());
  const p=await preflight(record,approval,step,b);
  const payoutBefore=BigInt(await rpc('eth_call',[{to:record.usdc,data:'0x70a08231'+addrWord(record.roles.payout.address)},'latest']));
  const summary={step,action:b.row.action,to:b.to,data:b.data,intent:b.intent,nonce:String(p.nonce),gas:String(b.gas),estimate:String(b.estimate),
    maxFeePerGas:String(MAX_FEE),maxPriorityFeePerGas:'1',baseFee:String(p.base),l1FeeBound:String(p.l1),operatorFeeBound:String(p.op),
    ceilingWei:String(p.ceiling),stepMaximumWei:b.row.maximumWei,ownerSpentWei:String(p.spent),ownerCeilingWei:approval.ceilingsWei.owner,expected:OWNER_STEPS[step]};
  console.log(JSON.stringify(summary,null,2));
  if(dryRun){console.log('Dry run: nothing signed.');return;}
  const signed=spawnSync('cast',['mktx','--account',account,'--from',record.roles.owner.address,'--chain','196','--rpc-url',RPC,
    '--nonce',String(p.nonce),'--gas-limit',String(b.gas),'--gas-price',String(MAX_FEE),'--priority-gas-price','1',b.to,b.data],
    {stdio:['inherit','pipe','inherit'],encoding:'utf8'});
  const raw=String(signed.stdout??'').match(/0x02[0-9a-fA-F]+/)?.[0];
  if(signed.status!==0||!raw){console.error('cast did not return a signed transaction; nothing was broadcast.');process.exitCode=1;return;}
  const t=decode(raw);
  const n=v=>BigInt(v??0);
  assert.equal(n(t.chainId),196n);assert.equal(t.type,'0x2');assert.equal(lc(t.to),lc(b.to));assert.equal(lc(t.input),lc(b.data));assert.equal(n(t.value),0n);
  assert.equal(n(t.nonce),p.nonce);assert.equal(n(t.gas),b.gas);assert.equal(n(t.maxFeePerGas),MAX_FEE);assert.equal(n(t.maxPriorityFeePerGas),PRIORITY);
  assert.equal((t.accessList??[]).length,0);assert.equal(lc(t.from??t.signer),lc(record.roles.owner.address),'Signed by another key');
  const hash=t.hash;assert.match(hash,/^0x[0-9a-f]{64}$/i);
  journal({event:'signed',step,hash,from:record.roles.owner.address,nonce:String(p.nonce),ceilingWei:String(p.ceiling),intent:b.intent,recordSha256:approval.recordSha256});
  try{await rpc('eth_sendRawTransaction',[raw]);}
  catch(e){const seen=await rpc('eth_getTransactionByHash',[hash]).catch(()=>null);
    if(!seen){journal({event:'unknown',step,hash,reason:String(e.message).slice(0,200)});console.error('Broadcast outcome unknown for '+hash+'. Do not resend. Run reconcile.');process.exitCode=1;return;}}
  console.error('Broadcast '+hash+'; waiting for the receipt and 2 confirmations…');
  const r=await receiptFor(hash);
  if(!r){journal({event:'unknown',step,hash,reason:'no receipt yet'});console.error('No receipt yet for '+hash+'. Do not resend. Run reconcile.');process.exitCode=1;return;}
  const check=await postcheck(record,step,b,r,{payout:payoutBefore});
  journal({event:'mined',ok:true,step,hash,block:Number(BigInt(r.blockNumber)),gasUsed:String(BigInt(r.gasUsed)),effectiveGasPrice:String(BigInt(r.effectiveGasPrice)),costWei:check.cost,decisions:check.decisions,proofs:check.proofs});
  console.log(JSON.stringify({step,hash,block:Number(BigInt(r.blockNumber)),costWei:check.cost,decisions:check.decisions,proofs:check.proofs,explorer:'https://www.okx.com/web3/explorer/xlayer/tx/'+hash},null,2));
}

async function approvalRequest(){
  const {record}=loadBound();const done=completed();
  assert.ok(done.has(9),'Step 9 must be mined first (it consumes the owner nonce)');assert.ok(!done.has(11),'Step 11 is already complete');
  const owner=record.roles.owner.address,head=await rpc('eth_getBlockByNumber',['latest',false]);
  const nonce=BigInt(await rpc('eth_call',[{to:record.account,data:'0x976ec92b'+addrWord(owner)},head.number]));
  const req={recipient:record.roles.payout.address,amount:150000,task:record.taskScope,nonce:String(nonce),deadline:String(BigInt(head.timestamp)+300n),
    account:record.account,terms:record.terms,actor:owner};
  const data=encodeExecute(req);
  assert.equal(await rpc('eth_call',[{from:owner,to:record.account,data},'latest']),'0x'+word(0),'Before approval the exact intent must still be refused');
  writeFileSync(INTENT,JSON.stringify(req,null,2)+'\n');
  journal({event:'approval-request',step:10,request:req});
  console.log('Paste this exact request into Nweta > Agreements > Exact payment approval (approver wallet). Expires at '+new Date(Number(req.deadline)*1000).toISOString()+':');
  console.log(JSON.stringify(req));
}

async function status(){
  const {record,approval}=loadBound();const st=await inspectAgreement(record.account,{rpcUrl:RPC});
  const bal=async a=>({okb:String(BigInt(await rpc('eth_getBalance',[a,'latest']))),usdc:String(BigInt(await rpc('eth_call',[{to:record.usdc,data:'0x70a08231'+addrWord(a)},'latest']))),
    nonce:String(BigInt(await rpc('eth_getTransactionCount',[a,'latest']))),pending:String(BigInt(await rpc('eth_getTransactionCount',[a,'pending'])))});
  const done=completed();
  console.log(JSON.stringify({recordSha256:approval.recordSha256,ownerStepsDone:[...done.keys()],ownerSpentWei:String([...done.values()].reduce((a,e)=>a+BigInt(e.costWei),0n)),
    agreement:{accepted:st.accepted,revoked:st.revoked,closed:st.closed,agentSpent:st.agentSpent,agentNonce:st.agentNonce,ownerBrake:st.ownerBrake,agentBrake:st.agentBrake},
    owner:await bal(record.roles.owner.address),agent:await bal(record.roles.agent.address),approver:await bal(record.roles.approver.address),
    payout:await bal(record.roles.payout.address),account:await bal(record.account),openJournal:await reconcile()},null,2));
}

if(import.meta.url===`file:///${process.argv[1].replace(/\\/g,'/')}`||process.argv[1]?.endsWith('proposal-b.mjs')){
  const [cmd,arg,...rest]=process.argv.slice(2);
  const account=rest.includes('--account')?rest[rest.indexOf('--account')+1]:'nweta-xlayer-mainnet';
  const dryRun=rest.includes('--dry-run')||arg==='--dry-run';
  try{
    if(cmd==='status')await status();
    else if(cmd==='owner')await owner(Number(arg),{dryRun,account});
    else if(cmd==='approval-request')await approvalRequest();
    else if(cmd==='reconcile')console.log(JSON.stringify(await reconcile(),null,2));
    else throw Error('Usage: status | owner <step> [--dry-run] | approval-request | reconcile');
  }catch(e){console.error('STOPPED: '+e.message);process.exitCode=1;}
}
