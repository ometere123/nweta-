#!/usr/bin/env node
// Fork test of the Stage 3 executor on an isolated localhost Anvil fork of X Layer.
// Impersonated deployer, test-only roles; nothing touches mainnet.
//   node protocol/test-stage-three-fork.mjs [port]
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {appendFileSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

const port=process.argv[2]??'8548',url='http://127.0.0.1:'+port;
const anvil=spawn('anvil',['--fork-url','https://rpc.xlayer.tech','--port',port,'--chain-id','196','--silent'],{stdio:'ignore'});
const dir=mkdtempSync(join(tmpdir(),'nweta-stage3-')),log=join(dir,'journal.log');
const env={...process.env,NWETA_STAGE_RPC:url,NWETA_RPC_TIMEOUT_MS:'180000'};
const run=(args,extra={})=>{
  try{return {ok:true,out:execFileSync('node',['protocol/stage-three.mjs',...args,'--log',log],{env:{...env,...extra},encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:1<<26})};}
  catch(e){return {ok:false,out:String(e.stdout??''),err:String(e.stderr??'')};}
};
const rpc=async(method,params=[])=>(await (await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})).json()).result;
const check=(name,ok,detail='')=>{console.log((ok?'PASS ':'FAIL ')+name+(ok||!detail?'':' :: '+detail.slice(-600)));if(!ok)process.exitCode=1;};
try{
  for(let i=0;i<60;i++){try{if(await rpc('eth_chainId'))break;}catch{}await delay(1000);}
  await rpc('anvil_impersonateAccount',['0x13f0a2d6d9f5fe9bec60cedf53d2a020da3a3710']);
  // 0. An unresolved intent with unchanged latest and pending nonces must block automatic resubmission.
  const block=Number(BigInt(await rpc('eth_blockNumber')));
  appendFileSync(log,JSON.stringify({t:new Date().toISOString(),event:'intent',nonce:10,label:'Descriptor sumBlock (circuit 40)',block})+'\n');
  let r=run(['execute']);
  check('unresolved intent blocks execution although the nonce is unchanged',!r.ok&&/unresolved intent/.test(r.err),r.err);
  r=run(['resolve','--nonce','10','--reason','short']);check('resolve requires a real reason',!r.ok,r.err);
  r=run(['resolve','--nonce','10','--reason','fork test: mempool empty, nonce 10 unchanged, no tx by nonce']);
  check('explicit resolution after checking the chain',r.ok,r.err);
  // 0b. Account generator rejects invalid inputs.
  const good={'--agent':'0x000000000000000000000000000000000000a9e7','--approver':'0x000000000000000000000000000000000000a99f','--payout':'0x0000000000000000000000000000000000009a01',
    '--task-text':'fork test task','--budget':'1000000','--cap':'200000','--reserve':'100000','--threshold':'100000','--allowance':'300000','--starts':String(Math.floor(Date.now()/1000)-60),'--ends':String(Math.floor(Date.now()/1000)+86400)};
  const gen=over=>run(['account',...Object.entries({...good,...over}).flat(),'--out',join(dir,'bad.json')]);
  for(const [name,over,re] of [['zero agent',{'--agent':'0x'+'0'.repeat(40)},/zero address/],['zero cap',{'--cap':'0'},/greater than zero/],
    ['uint32 overflow',{'--budget':'4294967296'},/uint32/],['past expiry',{'--ends':'1700000000','--starts':'1600000000'},/future/],
    ['agent equals approver',{'--approver':'0x000000000000000000000000000000000000a9e7'},/distinct/],['empty task',{'--task-text':' '},/task-text/],['cap above budget',{'--cap':'2000000'},/budget/]])
    {r=gen(over);check('generator rejects '+name,!r.ok&&re.test(r.err),r.err);}
  // 1. Descriptors with a dropped response after broadcasting the second row.
  r=run(['execute'],{NWETA_TEST_DROP_RESPONSE:'Descriptor sum (circuit 41)'});
  check('dropped response stops the run',!r.ok&&/response dropped/.test(r.err),r.err);
  r=run(['reconcile']);const s=JSON.parse(r.out);
  check('reconcile recovers the dropped transaction by nonce',r.ok&&s.rows[1].status==='confirmed'&&s.next===2,r.err||r.out);
  // 2. Continue: remaining descriptors, then stop at the template account row.
  r=run(['execute']);const e=r.ok&&JSON.parse(r.out);
  check('six descriptors deployed at predicted addresses and verify()',r.ok&&e.state.rows.slice(0,6).every(x=>x.status==='confirmed'&&x.verified),r.err);
  check('template account row is refused',r.ok&&/template/.test(e.stoppedAt??''),r.out);
  r=run(['verify']);check('verifier refuses to report completion while the account row is open',!r.ok&&/NOT complete/.test(r.err),r.err);
  // 3. Generate the account row with test-only roles and deploy it.
  const now=Number(BigInt((await rpc('eth_getBlockByNumber',['latest',false])).timestamp));
  const accountFile=join(dir,'stage3-account.json');
  r=run(['account','--agent','0x000000000000000000000000000000000000a9e7','--approver','0x000000000000000000000000000000000000a99f',
    '--payout','0x0000000000000000000000000000000000009a01','--task-text','fork test task','--budget','1000000','--cap','200000',
    '--reserve','100000','--threshold','100000','--allowance','300000','--starts',String(now-60),'--ends',String(now+3*86400),'--out',accountFile]);
  check('account row regenerated from roles',r.ok,r.err);
  r=run(['execute','--record',accountFile]);const a=r.ok&&JSON.parse(r.out);
  const acct=a&&a.state.rows[6].account;
  check('account deployed; roles, asset, descriptor bindings and d8 binding read back',r.ok&&a.done&&acct?.agent?.toLowerCase().endsWith('a9e7')&&acct.descriptors.length===5,r.err||r.out);
  check('terms hash equals the independent recomputation',!!acct&&acct.terms===acct.expectedTerms,JSON.stringify(acct));
  r=run(['verify','--record',accountFile,'--out',join(dir,'verification.json')]);const v=r.ok&&JSON.parse(r.out);
  check('verifier confirms all seven rows within their maxima and reports complete',r.ok&&v.complete===true&&v.confirmed.length===7&&v.open.length===0,r.err);
  if(v){console.log('fork total cost wei',v.totalCostWei);writeFileSync('docs/stage-three-fork-test.json',JSON.stringify({evidence:'isolated Anvil fork of X Layer; impersonated deployer; test-only roles',
    at:new Date().toISOString(),rows:v.confirmed.map(({label,nonce,address,gasUsed,costWei})=>({label,nonce,address,gasUsed,costWei})),totalCostWei:v.totalCostWei},null,2)+'\n');}
  // 4. The executor refuses mainnet signing on a fork and mainnet without approval.
  r=run(['execute','--account','x']);check('keystore signing refused on a fork',!r.ok&&/mainnet-only/.test(r.err),r.err);
}finally{anvil.kill();if(process.platform==='win32')spawn('taskkill',['/pid',String(anvil.pid),'/T','/F']);await delay(1000);rmSync(dir,{recursive:true,force:true});}
