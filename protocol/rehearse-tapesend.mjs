// Fork rehearsal of protocol/tapesend-exec.mjs against the accepted hub implementation. Local Anvil fork of X Layer only.
// Circuit 43 is moved on the fork to Anvil's public test account 0 so the executor's real signing path (cast mktx) runs.
import assert from 'node:assert/strict';
import {spawn,spawnSync,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {writeFileSync,readFileSync,mkdtempSync,renameSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {TAPESEND,readInbox,endpointOf,encodePublic,decodePublic,digestOf} from '../frontend/lib/tapesend.ts';

const PORT=8548,URL='http://127.0.0.1:'+PORT,OWNER='0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710';
const TEST='0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',STRANGER='0x70997970C51812dc3A010C7d01b50e0d17dc79C8';
const ANVIL0=execFileSync('cast',['wallet','private-key','--mnemonic','test test test test test test test test test test test junk','--mnemonic-index','0'],{encoding:'utf8'}).trim();
assert.equal(execFileSync('cast',['wallet','address',ANVIL0],{encoding:'utf8'}).trim().toLowerCase(),TEST.toLowerCase());
const dir=mkdtempSync(join(tmpdir(),'tapesend-exec-'));
const env={...process.env,NWETA_TAPESEND_RPC:URL,NWETA_TAPESEND_FORK_OWNER:TEST,NWETA_TAPESEND_FORK_KEY:ANVIL0,
  NWETA_TAPESEND_APPROVAL:join(dir,'approval.json'),NWETA_TAPESEND_LOG:join(dir,'journal.log'),NODE_NO_WARNINGS:'1'};
const rpc=async(m,p=[])=>{const r=await fetch(URL,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:m,params:p})});const j=await r.json();if(j.error)throw Object.assign(Error(j.error.message),{data:j.error.data});return j.result;};
const cast=(...a)=>execFileSync('cast',a.map(String),{encoding:'utf8'}).trim();
const evidence=[];
function run(label,args,extra={},expect='ok'){
  const r=spawnSync(process.execPath,['protocol/tapesend-exec.mjs',...args],{encoding:'utf8',env:{...env,...extra}});
  const out=r.stdout+r.stderr;const stopped=(out.match(/STOPPED: (.*)/)||[])[1]||(out.match(/FAULT [^\n]*/)||[])[0]||null;
  evidence.push({label,args:args.join(' '),exit:r.status,result:r.status===0?'ok':stopped});
  if(expect==='ok')assert.ok(r.status===0,label+': '+out.slice(-800));else assert.match(out,expect,label+': '+out.slice(-800));
  return out;
}
/** A direct hub call that must revert with the named custom error. */
async function reverts(label,from,data,error){
  const selector=cast('sig',error);
  let got=null;try{await rpc('eth_call',[{from,to:TAPESEND.hub,data},'latest']);}catch(e){got=String(e.data??e.message);}
  assert.ok(got&&got.toLowerCase().includes(selector.slice(2).toLowerCase()),label+': expected '+error+', got '+got);
  evidence.push({label,result:'reverted '+error});
}
const sendData=(to,payload)=>cast('calldata','send(address,uint256,bytes32,bytes32,bytes)',TAPESEND.processor,'43',to,'0x'+'0'.repeat(64),payload);

const anvil=spawn('anvil',['--fork-url','https://rpc.xlayer.tech','--port',String(PORT),'--silent'],{stdio:'ignore'});
try{
  for(let i=0;i<60;i++){try{await rpc('web3_clientVersion');break}catch{await delay(1000)}}
  const forkBlock=BigInt(await rpc('eth_blockNumber'));
  const COMMIT=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
  const sha=p=>createHash('sha256').update(execFileSync('git',['show',COMMIT+':'+p])).digest('hex');
  const proposal=JSON.parse(readFileSync('docs/tapesend-proposal.json','utf8'));
  // The executor binds to a commit; the rehearsal binds to the working copies, which must equal HEAD for the run to pass.
  writeFileSync(env.NWETA_TAPESEND_APPROVAL,JSON.stringify({commit:COMMIT,proposalSha256:sha('docs/tapesend-proposal.json'),moduleSha256:sha('frontend/lib/tapesend.ts'),
    executorSha256:sha('protocol/tapesend-exec.mjs'),maximumTotalWei:proposal.totals.maximumTotalWei,note:'FORK REHEARSAL ONLY'}));
  const to=endpointOf(TAPESEND.account);
  const before=BigInt(cast('call',TAPESEND.hub,'inboxCount(bytes32)(uint256)',to,'--rpc-url',URL).split(' ')[0]);
  const outBefore=BigInt(cast('call',TAPESEND.hub,'outboxCount(address)(uint256)',TAPESEND.container,'--rpc-url',URL).split(' ')[0]);

  // Sender authorization, before the circuit moves: a non-holder cannot send as circuit 43.
  const sample=encodePublic({subject:'x',body:'x'});
  await reverts('non-holder cannot send as circuit 43',STRANGER,sendData(to,sample),'NotHolder()');
  await reverts('endpoint with reserved bits set is rejected',OWNER,sendData('0x00000001'+to.slice(10),sample),'BadEndpoint()');
  await reverts('endpoint with a zero container is rejected',OWNER,sendData('0x'+'0'.repeat(22)+'c4'+'0'.repeat(40),sample),'BadEndpoint()');
  await reverts('endpoint with chain id zero is rejected',OWNER,sendData('0x'+'0'.repeat(24)+TAPESEND.account.slice(2),sample),'BadEndpoint()');
  await reverts('empty payload is rejected',OWNER,sendData(to,'0x'),'EmptyPayload()');
  await reverts('payload over 16,000 bytes is rejected',OWNER,sendData(to,'0x'+'ab'.repeat(16001)),'PayloadTooLarge(uint256,uint256)');
  assert.equal(cast('call',TAPESEND.hub,'endpointOf(address)(bytes32)',TAPESEND.account,'--rpc-url',URL),to);evidence.push({label:'endpoint encoding equals hub.endpointOf(account)',result:'ok'});

  // Fork only: move circuit 43 to the test account.
  await rpc('anvil_impersonateAccount',[OWNER]);
  await rpc('anvil_setBalance',[OWNER,'0x'+(10n**17n).toString(16)]);
  await rpc('eth_sendTransaction',[{from:OWNER,to:TAPESEND.processor,data:cast('calldata','transferFrom(address,address,uint256)',OWNER,TEST,'43')}]);
  await rpc('anvil_stopImpersonatingAccount',[OWNER]);
  await rpc('anvil_setBalance',[TEST,'0x'+BigInt(proposal.totals.maximumTotalWei).toString(16)]); // funded with exactly the approved maximum

  run('refuses without approval',['step','1','--dry-run'],{NWETA_TAPESEND_APPROVAL:join(dir,'missing.json')},/No owner approval record/);
  const badModule=join(dir,'tapesend.ts');writeFileSync(badModule,readFileSync('frontend/lib/tapesend.ts','utf8').replace('Agreement accepted','Agreement accepted!'));
  run('refuses a modified notification module',['step','1','--dry-run'],{NWETA_TAPESEND_MODULE:badModule},/differs from the approved commit/);
  run('refuses fork override against a non-fork RPC',['status'],{NWETA_TAPESEND_RPC:'https://rpc.xlayer.tech'},/local Anvil fork only/);
  run('refuses step 2 before step 1',['step','2','--dry-run'],{},/Out of order: next step is 1/);
  // Implementation change: TapeSend disables itself.
  const slotBefore=await rpc('eth_getStorageAt',[TAPESEND.hub,TAPESEND.implementationSlot,'latest']);
  await rpc('anvil_setStorageAt',[TAPESEND.hub,TAPESEND.implementationSlot,'0x000000000000000000000000dcc57797089ebd9f26e686379a4323f353a3f9c6']);
  for(let i=0;i<3;i++)await rpc('evm_mine'); // the gate reads two blocks behind the head
  run('implementation changed: TapeSend disabled',['step','1','--dry-run'],{},/TapeSend disabled/);
  await rpc('anvil_setStorageAt',[TAPESEND.hub,TAPESEND.implementationSlot,slotBefore]);
  for(let i=0;i<3;i++)await rpc('evm_mine');
  run('status',['status']);
  run('step 1 dry run',['step','1','--dry-run']);
  run('step 1 interrupted after signing (never broadcast)',['step','1'],{NWETA_TAPESEND_FAULT:'after-sign'},/FAULT after-sign/);
  run('step 1 after an unbroadcast signature',['step','1']);
  run('refuses to resend step 1',['step','1'],{},/already delivered on chain; next step is 2/);
  await rpc('evm_setAutomine',[false]);
  run('step 2 interrupted after broadcast',['step','2'],{NWETA_TAPESEND_FAULT:'after-broadcast'},/FAULT after-broadcast/);
  run('refuses step 3 while step 2 is pending',['step','3','--dry-run'],{},/Unresolved signed transaction/);
  run('refuses to re-sign step 2 while pending',['step','2'],{},/Unresolved signed transaction/);
  await rpc('evm_mine');await rpc('evm_setAutomine',[true]);
  run('pending step 2 mined: refuses to resend it',['step','2'],{},/already delivered on chain; next step is 3/);
  renameSync(env.NWETA_TAPESEND_LOG,env.NWETA_TAPESEND_LOG+'.bak');
  run('lost journal: on-chain digests still refuse completed steps',['step','1'],{},/already delivered on chain; next step is 3/);
  renameSync(env.NWETA_TAPESEND_LOG+'.bak',env.NWETA_TAPESEND_LOG);
  for(let n=3;n<=proposal.steps.length;n++)run('step '+n,['step',String(n)]);
  run('refuses an extra transaction',['step','7'],{},/already complete/);
  const v=JSON.parse(run('verify inbox, outbox and digests',['verify']).match(/\{[\s\S]*\}/)[0]);
  assert.equal(v.verified,true);assert.equal(v.messages.length,proposal.steps.length);
  // Receiving side: the inbox as the production interface reads it.
  const inbox=await readInbox(URL);
  const ours=inbox.filter(m=>m.fromNweta);
  assert.equal(ours.length,proposal.steps.length);assert.ok(ours.every(m=>m.verified&&m.kind==='public'&&m.notice));
  assert.equal(BigInt(inbox.length),before+BigInt(proposal.steps.length));
  const outAfter=BigInt(cast('call',TAPESEND.hub,'outboxCount(address)(uint256)',TAPESEND.container,'--rpc-url',URL).split(' ')[0]);
  assert.equal(outAfter,outBefore+BigInt(proposal.steps.length));
  for(const [i,m] of ours.entries()){assert.equal(m.digest,proposal.steps[i].digest);assert.equal(decodePublic(m.payload).subject,proposal.steps[i].subject);}
  // Digest integrity: a tampered payload does not match the stored digest.
  const tampered=(ours[0].payload.slice(0,-2)+'21');
  assert.notEqual(digestOf(tampered),ours[0].digest);evidence.push({label:'tampered payload fails the stored digest',result:'ok'});
  const journal=readFileSync(env.NWETA_TAPESEND_LOG,'utf8').trim().split('\n').map(l=>JSON.parse(l));
  const spent=journal.filter(e=>e.event==='mined').reduce((a,e)=>a+BigInt(e.costWei),0n);
  assert.ok(spent<=BigInt(proposal.totals.maximumTotalWei));
  const result={forkBlock:String(forkBlock),commit:COMMIT,hub:TAPESEND.hub,implementation:TAPESEND.acceptedImplementation,endpoint:to,sender:TAPESEND.container,
    inboxBefore:String(before),inboxAfter:String(inbox.length),outboxBefore:String(outBefore),outboxAfter:String(outAfter),
    transactionsMined:journal.filter(e=>e.event==='mined'&&e.ok).length,gasUsed:journal.filter(e=>e.event==='mined').map(e=>e.gasUsed),
    spentWei:String(spent),approvedMaximumWei:proposal.totals.maximumTotalWei,checks:evidence.length,evidence,
    received:ours.map(m=>({index:m.index,tx:m.txHash,digest:m.digest,verified:m.verified,subject:m.notice.subject}))};
  writeFileSync('docs/tapesend-fork-rehearsal.json',JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify({ok:true,checks:evidence.length,mined:result.transactionsMined,spentWei:result.spentWei,maximumWei:result.approvedMaximumWei},null,2));
}finally{anvil.kill();}
