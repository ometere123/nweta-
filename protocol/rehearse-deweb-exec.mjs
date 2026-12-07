// Fork rehearsal of protocol/deweb-exec.mjs with interruptions. Local Anvil fork of X Layer only; nothing touches mainnet.
// The circuit NFT is moved on the fork to Anvil's public test account 0 so the executor's real signing path (cast mktx) runs.
import assert from 'node:assert/strict';
import {spawn,spawnSync,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {writeFileSync,readFileSync,mkdtempSync,renameSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

const PORT=8547,URL='http://127.0.0.1:'+PORT,OWNER='0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710',CPU='0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355';
const TEST='0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';
// Anvil's documented public development key for account 0 (not a secret).
const ANVIL0=execFileSync('cast',['wallet','private-key','--mnemonic','test test test test test test test test test test test junk','--mnemonic-index','0'],{encoding:'utf8'}).trim();
assert.equal(execFileSync('cast',['wallet','address',ANVIL0],{encoding:'utf8'}).trim().toLowerCase(),TEST.toLowerCase());
const dir=mkdtempSync(join(tmpdir(),'deweb-exec-'));
const env={...process.env,NWETA_DEWEB_RPC:URL,NWETA_DEWEB_FORK_OWNER:TEST,NWETA_DEWEB_FORK_KEY:'',NWETA_DEWEB_APPROVAL:join(dir,'approval.json'),NWETA_DEWEB_LOG:join(dir,'journal.log')};
const rpc=async(m,p=[])=>{const r=await fetch(URL,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:m,params:p})});const j=await r.json();if(j.error)throw Error(j.error.message);return j.result;};
const evidence=[];
function run(label,args,extra={},expect='ok'){
  const r=spawnSync(process.execPath,['protocol/deweb-exec.mjs',...args],{encoding:'utf8',env:{...env,...extra}});
  const out=(r.stdout+r.stderr);const stopped=(out.match(/STOPPED: (.*)/)||[])[1]||(out.match(/FAULT [^\n]*/)||[])[0]||null;
  const ok=r.status===0;
  evidence.push({label,args:args.join(' '),exit:r.status,result:ok?'ok':stopped});
  if(expect==='ok')assert.ok(ok,label+': '+out.slice(-600));
  else if(expect instanceof RegExp)assert.match(out,expect,label+': '+out.slice(-600));
  return out;
}

const anvil=spawn('anvil',['--fork-url','https://rpc.xlayer.tech','--port',String(PORT),'--silent'],{stdio:'ignore'});
try{
  for(let i=0;i<60;i++){try{await rpc('web3_clientVersion');break}catch{await delay(1000)}}
  const forkBlock=BigInt(await rpc('eth_blockNumber'));
  env.NWETA_DEWEB_FORK_KEY=ANVIL0;
  // Approval record bound to the reviewed commit, exactly as the owner's would be.
  // Bind to the commit under review (HEAD); the executor refuses if the working copies differ from it.
  const COMMIT=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
  const sha=p=>createHash('sha256').update(execFileSync('git',['show',COMMIT+':'+p])).digest('hex');
  const proposal=JSON.parse(readFileSync('docs/deweb-proposal.json','utf8'));
  writeFileSync(env.NWETA_DEWEB_APPROVAL,JSON.stringify({commit:COMMIT,proposalSha256:sha('docs/deweb-proposal.json'),
    rehearsalSha256:sha('docs/deweb-final-rehearsal.json'),executorSha256:sha('protocol/deweb-exec.mjs'),artifactSha256:proposal.artifact.sha256,maximumTotalWei:proposal.totals.maximumTotalWei,bindMonths:proposal.bindMonths,note:'FORK REHEARSAL ONLY'}));
  // Fork only: move circuit 43 to the test account and fund it with exactly the approved maximum.
  await rpc('anvil_impersonateAccount',[OWNER]);
  await rpc('anvil_setBalance',[OWNER,'0x'+(10n**17n).toString(16)]);
  const xfer=execFileSync('cast',['calldata','transferFrom(address,address,uint256)',OWNER,TEST,'43'],{encoding:'utf8'}).trim();
  await rpc('eth_sendTransaction',[{from:OWNER,to:CPU,data:xfer}]);
  await rpc('anvil_stopImpersonatingAccount',[OWNER]);
  await rpc('anvil_setBalance',[TEST,'0x'+BigInt(proposal.totals.maximumTotalWei).toString(16)]);

  run('refuses without approval',['step','1','--dry-run'],{NWETA_DEWEB_APPROVAL:join(dir,'missing.json')},/No owner approval record/);
  const bad=join(dir,'tampered.html');writeFileSync(bad,readFileSync('deweb/index.html','utf8').replace('Nweta','Nwetq'));
  run('refuses a tampered artifact',['step','1','--dry-run'],{NWETA_DEWEB_ARTIFACT:bad},/artifact hash differs/);
  run('refuses fork override against a non-fork RPC',['status'],{NWETA_DEWEB_RPC:'https://rpc.xlayer.tech'},/local Anvil fork only/);
  run('refuses step 2 before step 1',['step','2','--dry-run'],{},/next step is 1/);
  run('status before',['status']);
  run('step 1 dry run',['step','1','--dry-run']);
  run('step 1 interrupted after signing',['step','1'],{NWETA_DEWEB_FAULT:'after-sign'},/FAULT after-sign/);
  run('refuses to continue with an unresolved signature',['step','1'],{},/Unresolved signed transaction/);
  run('reconcile: signed but never broadcast',['reconcile'],{NWETA_DEWEB_ACCEPT_DROPPED:'1'},/"recorded": "dropped"/);
  run('step 1 (container opened, 0.08 OKB)',['step','1']);
  run('refuses a second container payment',['step','1'],{},/next step is 2|already complete/);
  run('step 2 putFile',['step','2']);
  // Pending transaction: auto-mining paused so the broadcast stays unmined while the process is interrupted.
  await rpc('evm_setAutomine',[false]);
  run('step 3 interrupted after broadcast',['step','3'],{NWETA_DEWEB_FAULT:'after-broadcast'},/FAULT after-broadcast/);
  run('refuses step 4 while step 3 is pending',['step','4'],{},/Unresolved signed transaction/);
  run('refuses to re-sign step 3 while pending',['step','3'],{},/Unresolved signed transaction/);
  await rpc('evm_mine');await rpc('evm_setAutomine',[true]);
  run('reconcile: broadcast and mined',['reconcile'],{},/"recorded": true/);
  run('refuses to resend chunk 1',['step','3'],{},/next step is 4/);
  run('step 4 appendChunk',['step','4']);
  // Lost journal: on-chain state alone still prevents resending a completed step.
  renameSync(env.NWETA_DEWEB_LOG,env.NWETA_DEWEB_LOG+'.bak');
  run('lost journal: refuses completed chunk 2',['step','4'],{},/next step is 5/);
  renameSync(env.NWETA_DEWEB_LOG+'.bak',env.NWETA_DEWEB_LOG);
  run('step 5 appendChunk (resumed upload completes)',['step','5']);
  run('step 6 setFallback',['step','6']);
  run('step 7 bind '+proposal.bindMonths+' months',['step','7']);
  run('refuses an eighth transaction',['step','7'],{},/All seven steps are already complete/);
  const v=JSON.parse(run('verify readback, resolution and expiry',['verify']).match(/\{[\s\S]*\}/)[0]);
  assert.equal(v.verified,true);assert.equal(v.isLive,true);assert.equal(v.fallbackPath,'/index.html');
  // Expiry: past the paid month the name stops resolving; content remains.
  const until=BigInt(v.bindingPaidUntil);
  const head=BigInt((await rpc('eth_getBlockByNumber',['latest',false])).timestamp);
  const binding='0x68809Fd2fb343aA57D0aeB7f33Defe477c9666f9';
  const liveAt=async()=>execFileSync('cast',['call',binding,'isLive(string,address)(bool)','43.2.272.tape',proposal.container,'--rpc-url',URL],{encoding:'utf8'}).trim();
  assert.equal(until-head<=BigInt(proposal.bindMonths*2592000)&&until-head>BigInt(proposal.bindMonths*2592000-3600),true,'Binding term differs from the proposal');
  await rpc('evm_increaseTime',[Number(until-head)-3600]);await rpc('evm_mine');
  const liveBeforeExpiry=await liveAt();assert.equal(liveBeforeExpiry,'true');
  await rpc('evm_increaseTime',[3660]);await rpc('evm_mine');
  const expired=await liveAt();assert.equal(expired,'false');
  const journal=readFileSync(env.NWETA_DEWEB_LOG,'utf8').trim().split('\n').map(l=>JSON.parse(l));
  const spent=journal.filter(e=>e.event==='mined').reduce((a,e)=>a+BigInt(e.costWei),0n);
  const remaining=BigInt(await rpc('eth_getBalance',[TEST,'latest']));
  // On-chain bytes rendered from the fork for the browser check.
  const html=execFileSync('cast',['call','0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6','read(address,string)(bytes)',proposal.container,'/index.html','--rpc-url',URL],{encoding:'utf8',maxBuffer:4*1024*1024}).trim();
  writeFileSync(join(dir,'onchain.html'),Buffer.from(html.slice(2),'hex'));
  const result={forkBlock:String(forkBlock),container:proposal.container,name:'43.2.272.tape',verify:v,
    commit:COMMIT,bindMonths:proposal.bindMonths,bindingTermSeconds:String(until-head),liveOneHourBeforeExpiry:liveBeforeExpiry,liveAfterExpiry:expired,
    transactionsMined:journal.filter(e=>e.event==='mined'&&e.ok).length,spentWei:String(spent),approvedMaximumWei:proposal.totals.maximumTotalWei,
    fundedExactlyMaximumWei:true,remainingWei:String(remaining),onchainHtml:join(dir,'onchain.html'),evidence,
    journal:journal.map(({at,...e})=>e)};
  writeFileSync('docs/deweb-exec-rehearsal.json',JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify({ok:true,checks:evidence.length,spentWei:result.spentWei,liveAfterExpiry:expired,onchainHtml:result.onchainHtml},null,2));
}finally{anvil.kill();}
