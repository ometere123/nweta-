// Owner-side executor for the reviewed DeWEB publication (docs/deweb-proposal.json): seven transactions from the deployer,
// one per invocation, signed by cast at its own keystore password prompt. Nothing here reads a key or a password.
//   node protocol/deweb-exec.mjs status
//   node protocol/deweb-exec.mjs step <1..7> [--dry-run] [--account nweta-xlayer-mainnet]
//   node protocol/deweb-exec.mjs reconcile          (resolve a signed transaction whose outcome was not observed)
//   node protocol/deweb-exec.mjs verify             (readback of every byte, SHA-256, name resolution, binding expiry)
// Every transaction: proposal, rehearsal and approval bound to the reviewed commit by SHA-256; artifact hash checked;
// circuit ownership, contract wiring, pinned code hashes, opening fee, monthly fee and name availability re-read;
// on-chain state decides which step is next (a completed step is never resent, so the container fee cannot be paid twice);
// calldata must equal the fork-rehearsed calldata byte for byte; gas = min(1.2 x estimate, step limit) with >= 10 % headroom;
// value + gas x 0.05 gwei + L1/operator fee bounds <= the step maximum, and the running total <= the approved maximum;
// the signed bytes are decoded and compared field by field; the hash is journaled before a single broadcast.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync,execFileSync} from 'node:child_process';
import {readFileSync,appendFileSync,existsSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';

const PROPOSAL='docs/deweb-proposal.json',REHEARSAL='docs/deweb-final-rehearsal.json';
const APPROVAL=process.env.NWETA_DEWEB_APPROVAL??'docs/deweb-approval.json';
const LOG=process.env.NWETA_DEWEB_LOG??'docs/deweb-submissions.log';
const ARTIFACT=process.env.NWETA_DEWEB_ARTIFACT??'deweb/index.html';
const RPC=process.env.NWETA_DEWEB_RPC??'https://rpc.xlayer.tech';
const OWNER='0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710';
const CPU='0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355',FACTORY='0x1f09DAeFA827f02CBb40967cc91b259763760761',CIRCUIT=43n,NAME='43.2.272.tape';
const OPENER='0x536adD8F30f03b69f6fbF29d425A816A0dC50106',SITE='0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6',BINDING='0x68809Fd2fb343aA57D0aeB7f33Defe477c9666f9';
const ORACLE='0x420000000000000000000000000000000000000f',IMPL_SLOT='0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';
// keccak256 of runtime code, read from mainnet on 2026-12-07. Any upgrade or redeployment stops the executor.
const PINS={[OPENER]:'0xf0c334d8d72983af1c38694dac7a1c83348c0c000cbb987467d2aedee06999fd',
  '0xa85c4143d1d4a77f54b8e4ecc9e6d1418afea45f':'0xec8c29acef66eb1bf973d6e80202258830631b7b2849f75d04365c6f80443e6d', // SiteRegistry implementation
  '0x5ebf29b80789e548907c707530c3c7607c4347df':'0x6cdc2f5fa922b4f73d3e37644b0fcfc6bf153279464581611818cd88ee27aa2d', // DomainBinding implementation
  [CPU]:'0x57aa306fd0be97087da3534e03398f5ff4efd533b5be4e45a405ce86fa6717d5'};
const OPEN_FEE=80_000_000_000_000_000n,MAX_FEE=50_000_000n,PRIORITY=1n,PATH='/index.html',MIME='text/html',CHUNK=12000;

const lc=a=>String(a).toLowerCase();
const shaFile=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
async function rpc(method,params=[]){
  for(let i=0;;i++){
    try{const r=await fetch(RPC,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(20000)});
      const j=await r.json();if(j.error)throw Object.assign(Error(j.error.message),{rpc:true});return j.result;}
    catch(e){if(e.rpc||i>=3||method==='eth_sendRawTransaction')throw e;await delay(1500*(i+1));}
  }
}
const cast=(...a)=>execFileSync('cast',a.map(String),{encoding:'utf8',maxBuffer:8*1024*1024}).trim();
const call=(to,sig,...args)=>cast('call',to,sig,...args,'--rpc-url',RPC);
const num=v=>BigInt(String(v).split(/\s/)[0]);
const rows=()=>existsSync(LOG)?readFileSync(LOG,'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l)):[];
const journal=e=>appendFileSync(LOG,JSON.stringify({at:new Date().toISOString(),...e})+'\n');

/** Fork runs only: on a local Anvil fork the owner may be a test account that holds the circuit there. */
async function forkOwner(){
  if(!process.env.NWETA_DEWEB_FORK_OWNER)return OWNER;
  assert.match(await rpc('web3_clientVersion'),/^anvil\//i,'NWETA_DEWEB_FORK_OWNER is allowed on a local Anvil fork only');
  assert.match(RPC,/^http:\/\/127\.0\.0\.1:\d+$/,'Fork owner override requires a localhost RPC');
  return process.env.NWETA_DEWEB_FORK_OWNER;
}

export function loadBound(){
  assert.ok(existsSync(APPROVAL),'No owner approval record ('+APPROVAL+'). Nothing can be signed before the owner approves this exact proposal.');
  const approval=JSON.parse(readFileSync(APPROVAL,'utf8')),proposal=JSON.parse(readFileSync(PROPOSAL,'utf8')),rehearsal=JSON.parse(readFileSync(REHEARSAL,'utf8'));
  // The proposal, the rehearsal and this executor must all be the files at the approved commit.
  for(const [p,k] of [[PROPOSAL,'proposalSha256'],[REHEARSAL,'rehearsalSha256'],['protocol/deweb-exec.mjs','executorSha256']]){
    const committed=execFileSync('git',['show',approval.commit+':'+p]);
    assert.equal(createHash('sha256').update(committed).digest('hex'),approval[k],p+' at the approved commit differs from the approved SHA-256');
    assert.equal(committed.toString(),readFileSync(p,'utf8').replace(/\r\n/g,'\n'),p+' differs from the approved commit');
  }
  const data=readFileSync(ARTIFACT),hash='0x'+createHash('sha256').update(data).digest('hex');
  assert.equal(hash,proposal.artifact.sha256,'The artifact hash differs from the proposal');assert.equal(hash,approval.artifactSha256,'The artifact hash differs from the approval');
  assert.equal(data.length,proposal.artifact.size);assert.equal(rehearsal.sha256,hash);assert.equal(rehearsal.size,data.length);
  assert.equal(String(approval.maximumTotalWei),proposal.totals.maximumTotalWei,'Approved maximum differs from the proposal');
  assert.ok(Number.isInteger(proposal.bindMonths)&&proposal.bindMonths>=1&&proposal.bindMonths<=120,'Invalid binding term');
  assert.equal(Number(approval.bindMonths),proposal.bindMonths,'The approved binding term differs from the proposal');
  assert.equal(lc(proposal.container),lc(rehearsal.container));assert.equal(proposal.name,NAME);assert.equal(proposal.transactions.length,7);
  // Calldata is derived from the artifact and must equal the rehearsed calldata byte for byte.
  const parts=Array.from({length:Math.ceil(data.length/CHUNK)},(_,i)=>'0x'+data.subarray(i*CHUNK,(i+1)*CHUNK).toString('hex'));
  assert.equal(parts.length,proposal.artifact.chunks);
  const c=proposal.container,steps=[
    {n:1,to:OPENER,value:OPEN_FEE,data:cast('calldata','open(address,uint256)',CPU,CIRCUIT)},
    {n:2,to:SITE,value:0n,data:cast('calldata','putFile(address,string,string,bytes32,bytes)',c,PATH,MIME,hash,parts[0])},
    ...parts.slice(1).map((p,i)=>({n:3+i,to:SITE,value:0n,index:i+1,data:cast('calldata','appendChunk(address,string,uint256,bytes)',c,PATH,i+1,p)})),
    {n:6,to:SITE,value:0n,data:cast('calldata','setFallback(address,string)',c,PATH)},
    {n:7,to:BINDING,value:0n,data:cast('calldata','bind(string,address,uint256)',NAME,c,proposal.bindMonths)}];
  steps.forEach((s,i)=>{const r=proposal.transactions[i],h=rehearsal.rows[i];
    assert.equal(r.n,s.n);assert.equal(lc(r.target),lc(s.to));assert.equal(lc(h.target),lc(s.to));assert.equal(BigInt(r.valueWei),s.value);
    assert.equal(lc(h.unsignedCalldata),lc(s.data),'Step '+s.n+' calldata differs from the rehearsal');
    Object.assign(s,{gasLimit:BigInt(r.gasLimit),maximumWei:BigInt(r.maximumWei),signature:r.signature});});
  return {approval,proposal,data,hash,steps,container:c};
}

/** Live checks of everything the proposal assumed, at the current block. */
async function environment(b,owner){
  assert.equal(BigInt(await rpc('eth_chainId')),196n,'Not X Layer (196)');
  for(const [addr,pin] of Object.entries(PINS))assert.equal(lc(cast('keccak',await rpc('eth_getCode',[addr,'latest']))),pin,'Code changed at '+addr);
  const impl=async p=>'0x'+(await rpc('eth_getStorageAt',[p,IMPL_SLOT,'latest'])).slice(26);
  assert.equal(await impl(SITE),'0xa85c4143d1d4a77f54b8e4ecc9e6d1418afea45f','SiteRegistry was upgraded');
  assert.equal(await impl(BINDING),'0x5ebf29b80789e548907c707530c3c7607c4347df','DomainBinding was upgraded');
  assert.equal(lc(call(FACTORY,'cpuAt(uint256)(address)',272)),lc(CPU),'Processor 272 differs');
  assert.equal(lc(call(CPU,'ownerOf(uint256)(address)',CIRCUIT)),lc(owner),'Circuit 43 is not owned by the signer');
  assert.equal(lc(call(OPENER,'accountOf(address,uint256)(address)',CPU,CIRCUIT)),lc(b.container),'Container address differs');
  assert.equal(num(call(OPENER,'FEE()(uint256)')),OPEN_FEE,'Container opening fee changed');
  assert.equal(lc(call(SITE,'opener()(address)')),lc(OPENER));assert.equal(lc(call(BINDING,'registry()(address)')),lc(SITE));
  assert.equal(num(call(BINDING,'monthlyFee()(uint256)')),0n,'DomainBinding monthly fee is no longer 0; the reviewed bind sends no value');
  const head=await rpc('eth_getBlockByNumber',['latest',false]),now=BigInt(head.timestamp);
  const nameHash=call(BINDING,'hashOf(string)(bytes32)',NAME);
  const anyUntil=num(call(BINDING,'anyPaidUntil(bytes32)(uint256)',nameHash)),ours=num(call(BINDING,'paidUntil(bytes32,address)(uint256)',nameHash,b.container));
  assert.ok(anyUntil<=now||ours>now,'The name '+NAME+' is bound to another container until '+anyUntil);
  return {head,now,nameAvailable:anyUntil<=now,ourPaidUntil:ours};
}

/** On-chain completion of each step; the journal is never the only source of truth. */
async function progress(b){
  const opened=call(OPENER,'isOpened(address,uint256)(bool)',CPU,CIRCUIT)==='true';
  // chunksOf returns one storage pointer per stored chunk.
  const chunks=opened?BigInt((call(SITE,'chunksOf(address,string)(address[])',b.container,PATH).match(/0x[0-9a-fA-F]{40}/g)||[]).length):0n;
  let infoHash=null;if(chunks>0n)infoHash=lc(call(SITE,'fileInfo(address,string)(uint32,string,bytes32,uint40,uint256)',b.container,PATH).split('\n')[2].trim());
  const fallback=opened?JSON.parse(call(SITE,'fallbackPath(address)(string)',b.container)||'""'):'';
  const live=call(BINDING,'isLive(string,address)(bool)',NAME,b.container)==='true';
  const done={1:opened,2:chunks>=1n,3:chunks>=2n,4:chunks>=3n,5:chunks>=4n,6:fallback===PATH,7:live};
  if(chunks>0n)assert.equal(infoHash,lc(b.hash),'The container holds a different /index.html');
  assert.ok(chunks<=4n,'More chunks than reviewed');
  const next=[1,2,3,4,5,6,7].find(n=>!done[n])??null;
  for(let n=1;n<(next??8);n++)assert.ok(done[n],'Step '+n+' is incomplete while a later step is complete');
  return {done,next,chunks:Number(chunks),fallback,live};
}

async function fees(gas,dataBytes){
  const c=d=>rpc('eth_call',[{to:ORACLE,data:d},'latest']);
  const w=v=>BigInt(v).toString(16).padStart(64,'0');
  return {l1:BigInt(await c('0xf1c7a58b'+w(dataBytes+120))),op:BigInt(await c('0x275aedd2'+w(gas))),base:BigInt((await rpc('eth_getBlockByNumber',['latest',false])).baseFeePerGas)};
}

const spentWei=()=>rows().filter(e=>e.event==='mined').reduce((a,e)=>a+BigInt(e.costWei),0n);

export async function reconcile({record=true}={}){
  const all=rows(),out=[];
  for(const e of all.filter(e=>e.event==='signed')){
    if(all.some(x=>(x.event==='mined'||x.event==='dropped')&&x.hash===e.hash))continue;
    const r=await rpc('eth_getTransactionReceipt',[e.hash]).catch(()=>null);
    const tx=await rpc('eth_getTransactionByHash',[e.hash]).catch(()=>null);
    const used=BigInt(await rpc('eth_getTransactionCount',[e.from,'latest']))>BigInt(e.nonce);
    const row={step:e.step,hash:e.hash,mined:!!r,status:r?.status??null,inMempool:!!tx&&!r,nonceUsed:used};
    if(record&&r){
      const cost=BigInt(r.gasUsed)*BigInt(r.effectiveGasPrice)+BigInt(r.l1Fee??0)+BigInt(r.operatorFee??0)+BigInt(e.valueWei??0)*(r.status==='0x1'?1n:0n);
      journal({event:'mined',ok:r.status==='0x1',step:e.step,hash:e.hash,block:Number(BigInt(r.blockNumber)),costWei:String(cost),via:'reconcile'});row.recorded=true;
    }else if(record&&!tx&&used){journal({event:'dropped',step:e.step,hash:e.hash,reason:'nonce consumed by another transaction'});row.recorded='dropped';}
    else if(record&&!tx&&!used&&process.env.NWETA_DEWEB_ACCEPT_DROPPED==='1'){journal({event:'dropped',step:e.step,hash:e.hash,reason:'not known to the node and nonce unused'});row.recorded='dropped';}
    out.push(row);
  }
  return out;
}

async function step(n,{dryRun,account}){
  const owner=await forkOwner(),b=loadBound();
  const open=await reconcile();
  assert.ok(open.every(o=>o.recorded),'Unresolved signed transaction; do not resend. Wait and run reconcile: '+JSON.stringify(open));
  const env=await environment(b,owner),p=await progress(b);
  assert.ok(p.next!==null,'All seven steps are already complete');
  assert.equal(n,p.next,'On-chain state says the next step is '+p.next+', not '+n+(p.done[n]?' (step '+n+' is already complete)':''));
  const s=b.steps[n-1];
  if(n===1)assert.equal(call(OPENER,'isDeployed(address,uint256)(bool)',CPU,CIRCUIT),'false','The container is already deployed; the opening fee is never paid twice');
  if(n>=3&&n<=5)assert.equal(p.chunks,s.index,'Chunk '+s.index+' must be the next chunk');
  if(n===7){assert.ok(env.nameAvailable||env.ourPaidUntil>env.now,'Name unavailable');
    assert.ok(BigInt(b.proposal.bindMonths)*num(call(BINDING,'MONTH()(uint256)'))<=num(call(BINDING,'MAX_AHEAD()(uint256)')),'Binding term exceeds MAX_AHEAD');}
  const latest=BigInt(await rpc('eth_getTransactionCount',[owner,'latest'])),pending=BigInt(await rpc('eth_getTransactionCount',[owner,'pending']));
  assert.equal(latest,pending,'The owner has a pending transaction');
  const tx={from:owner,to:s.to,data:s.data,value:'0x'+s.value.toString(16)};
  await rpc('eth_call',[tx,'latest']);
  const estimate=BigInt(await rpc('eth_estimateGas',[tx,'latest']));
  const wanted=(estimate*12n+9n)/10n,gas=wanted<s.gasLimit?wanted:s.gasLimit;
  assert.ok(gas*10n>=estimate*11n,`estimate ${estimate} leaves under 10 % headroom below the step limit ${s.gasLimit}`);
  const f=await fees(gas,(s.data.length-2)/2);
  assert.ok(f.base+PRIORITY<=MAX_FEE,'Base fee '+f.base+' + 1 exceeds 0.05 gwei: wait');
  const ceiling=s.value+gas*MAX_FEE+f.l1+f.op,spent=spentWei();
  assert.ok(ceiling<=s.maximumWei,`ceiling ${ceiling} exceeds the step maximum ${s.maximumWei}`);
  assert.ok(spent+ceiling<=BigInt(b.approval.maximumTotalWei),'The approved maximum total would be exceeded');
  const balance=BigInt(await rpc('eth_getBalance',[owner,'latest']));assert.ok(balance>=ceiling,`Balance ${balance} is below this step ceiling ${ceiling}`);
  const summary={step:n,signature:s.signature,to:s.to,valueWei:String(s.value),calldataBytes:(s.data.length-2)/2,nonce:String(latest),gas:String(gas),estimate:String(estimate),
    maxFeePerGas:String(MAX_FEE),baseFee:String(f.base),l1FeeBound:String(f.l1),operatorFeeBound:String(f.op),ceilingWei:String(ceiling),stepMaximumWei:String(s.maximumWei),
    spentWei:String(spent),approvedMaximumWei:b.approval.maximumTotalWei,balanceWei:String(balance)};
  console.log(JSON.stringify(summary,null,2));
  if(dryRun){console.log('Dry run: nothing signed.');return;}
  const signer=process.env.NWETA_DEWEB_FORK_OWNER?['--private-key',process.env.NWETA_DEWEB_FORK_KEY]:['--account',account];
  if(process.env.NWETA_DEWEB_FORK_OWNER)assert.ok(process.env.NWETA_DEWEB_FORK_KEY,'Fork key required with the fork owner');
  const signed=spawnSync('cast',['mktx',...signer,'--from',owner,'--chain','196','--rpc-url',RPC,'--nonce',String(latest),'--gas-limit',String(gas),
    '--gas-price',String(MAX_FEE),'--priority-gas-price','1','--value',String(s.value),s.to,s.data],{stdio:['inherit','pipe','inherit'],encoding:'utf8'});
  const raw=String(signed.stdout??'').match(/0x02[0-9a-fA-F]+/)?.[0];
  if(signed.status!==0||!raw){console.error('cast did not return a signed transaction; nothing was broadcast.');process.exitCode=1;return;}
  const d=JSON.parse(execFileSync('cast',['decode-transaction',raw],{encoding:'utf8'}));const t=typeof d==='string'?JSON.parse(d):d;
  const k=cast('keccak',raw),v=x=>BigInt(x??0);
  assert.equal(lc(t.hash),lc(k),'Decoded hash differs from keccak(raw)');
  assert.equal(v(t.chainId),196n);assert.equal(t.type,'0x2');assert.equal(lc(t.to),lc(s.to));assert.equal(lc(t.input),lc(s.data));assert.equal(v(t.value),s.value);
  assert.equal(v(t.nonce),latest);assert.equal(v(t.gas),gas);assert.equal(v(t.maxFeePerGas),MAX_FEE);assert.equal(v(t.maxPriorityFeePerGas),PRIORITY);
  assert.equal((t.accessList??[]).length,0);assert.equal(lc(t.from??t.signer),lc(owner),'Signed by another key');
  journal({event:'signed',step:n,hash:k,from:owner,nonce:String(latest),valueWei:String(s.value),ceilingWei:String(ceiling),proposalSha256:b.approval.proposalSha256,artifactSha256:b.hash});
  if(process.env.NWETA_DEWEB_FAULT==='after-sign'){console.error('FAULT after-sign (fork rehearsal): not broadcast.');process.exitCode=3;return;}
  try{await rpc('eth_sendRawTransaction',[raw]);}
  catch(e){if(!(await rpc('eth_getTransactionByHash',[k]).catch(()=>null))){journal({event:'unknown',step:n,hash:k,reason:String(e.message).slice(0,200)});
    console.error('Broadcast outcome unknown for '+k+'. Do not resend. Run reconcile.');process.exitCode=1;return;}}
  if(process.env.NWETA_DEWEB_FAULT==='after-broadcast'){console.error('FAULT after-broadcast (fork rehearsal): exiting before the receipt.');process.exitCode=3;return;}
  console.error('Broadcast '+k+'; waiting for the receipt…');
  let r=null;for(let i=0;i<180&&!r;i++){r=await rpc('eth_getTransactionReceipt',[k]).catch(()=>null);if(!r)await delay(2000);}
  if(!r){console.error('No receipt yet for '+k+'. Do not resend. Run reconcile.');process.exitCode=1;return;}
  const cost=BigInt(r.gasUsed)*BigInt(r.effectiveGasPrice)+BigInt(r.l1Fee??0)+BigInt(r.operatorFee??0)+(r.status==='0x1'?s.value:0n);
  journal({event:'mined',ok:r.status==='0x1',step:n,hash:k,block:Number(BigInt(r.blockNumber)),gasUsed:String(BigInt(r.gasUsed)),costWei:String(cost)});
  assert.equal(r.status,'0x1','The transaction reverted');
  assert.ok(cost<=s.maximumWei,'Actual cost exceeds the step maximum');
  const after=await progress(b);assert.ok(after.done[n],'Step '+n+' is not reflected on chain');
  if(n===1){assert.equal(call(SITE,'isOpenedContainer(address)(bool)',b.container),'true');
    const tok=call(b.container,'token()(uint256,address,uint256)').split(/\r?\n/);assert.equal(num(tok[0]),196n);assert.equal(lc(tok[1].trim()),lc(CPU));assert.equal(num(tok[2]),CIRCUIT);}
  console.log(JSON.stringify({step:n,hash:k,block:Number(BigInt(r.blockNumber)),costWei:String(cost),next:after.next,explorer:'https://www.okx.com/web3/explorer/xlayer/tx/'+k},null,2));
}

async function verify(){
  const b=loadBound(),p=await progress(b);
  assert.ok(p.next===null,'Publication incomplete; next step '+p.next);
  const out=JSON.parse(execFileSync(process.execPath,['protocol/deweb.mjs',b.container,'verify',ARTIFACT],{encoding:'utf8',env:{...process.env,RPC_URL:RPC,NWETA_DEWEB_CHUNK_BYTES:String(CHUNK)}}));
  assert.equal(out.hash,b.hash);
  const whole=call(SITE,'read(address,string)(bytes)',b.container,PATH);
  assert.equal('0x'+createHash('sha256').update(Buffer.from(whole.slice(2),'hex')).digest('hex'),b.hash,'read() differs');
  const now=BigInt((await rpc('eth_getBlockByNumber',['latest',false])).timestamp);
  const until=num(call(BINDING,'containerPaidUntil(address)(uint256)',b.container));
  const result={verified:true,container:b.container,name:NAME,sha256:b.hash,size:b.data.length,chunks:p.chunks,fallbackPath:p.fallback,isLive:p.live,
    readbackBlock:out.block,bindingPaidUntil:String(until),bindingExpiresUtc:new Date(Number(until)*1000).toISOString(),secondsRemaining:String(until-now),
    renewal:'Before expiry the owner calls DomainBinding.bind("'+NAME+'", container, months) with value monthlyFee() x months (0 today, set by the DomainBinding owner); up to MAX_AHEAD (120 months) ahead. Content stays in SiteRegistry after expiry; only isLive turns false.'};
  console.log(JSON.stringify(result,null,2));
  return result;
}

async function status(){
  const owner=await forkOwner(),b=loadBound(),env=await environment(b,owner),p=await progress(b);
  console.log(JSON.stringify({owner,container:b.container,name:NAME,artifactSha256:b.hash,approvedMaximumWei:b.approval.maximumTotalWei,spentWei:String(spentWei()),
    balanceWei:String(BigInt(await rpc('eth_getBalance',[owner,'latest']))),nonce:String(BigInt(await rpc('eth_getTransactionCount',[owner,'latest']))),
    nameAvailable:env.nameAvailable,progress:p,openJournal:await reconcile({record:false})},null,2));
}

if(process.argv[1]?.replace(/\\/g,'/').endsWith('protocol/deweb-exec.mjs')){
  const [cmd,arg,...rest]=process.argv.slice(2),all=[arg,...rest];
  const account=all.includes('--account')?all[all.indexOf('--account')+1]:'nweta-xlayer-mainnet';
  try{
    if(cmd==='status')await status();
    else if(cmd==='step')await step(Number(arg),{dryRun:all.includes('--dry-run'),account});
    else if(cmd==='reconcile')console.log(JSON.stringify(await reconcile(),null,2));
    else if(cmd==='verify')await verify();
    else throw Error('Usage: status | step <1..7> [--dry-run] [--account name] | reconcile | verify');
  }catch(e){console.error('STOPPED: '+e.message);process.exitCode=1;}
}
