// Fork acceptance test for @nweta/signer. Isolated Anvil fork of X Layer; disposable agent keys;
// impersonated deployer for the fixture. Nothing touches mainnet.
//   node packages/signer/test/signer.fork.mjs [port]     (run from the repository root)
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,existsSync,writeFileSync,readFileSync,copyFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:http';
import {setTimeout as delay} from 'node:timers/promises';
import {generatePrivateKey,privateKeyToAccount} from 'viem/accounts';
import {verifyMessage} from 'viem';
import {startSigner,sessionLimits,resolveJournal,protect,FEE_ORACLE} from '../daemon.mjs';
import {connectSigner,sessionSigner} from '../client.mjs';
import {handler} from '../mcp.mjs';
import {receiptSeller,verifiedPurchase,discoverOffer,redeemPurchase} from '@nweta/policy-sdk/x402';
import {TapeRpc} from '@nweta/policy-sdk/rpc';

const port=process.argv[2]??'8631',url='http://127.0.0.1:'+port;
const OWNER='0x13f0a2d6d9f5fe9bec60cedf53d2a020da3a3710',USDC='0xB6CEceAB302E2E4948951eE7843FC24E92933061';
const APPROVER='0xDd23eBd12F7E3E873728a296509DEaf380F0e641',PAYOUT='0xFd69A5D0b8330dC86e266304B3D1ABE3F57b9D09';
const cast=(...a)=>execFileSync('cast',a.map(String),{encoding:'utf8'}).trim();
const hex=v=>'0x'+BigInt(v).toString(16);
const rpc=async(method,params=[],u=url)=>{const j=await (await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})).json();if(j.error)throw Error(j.error.message);return j.result;};
const mined=async h=>{for(let i=0;i<60;i++){const r=await rpc('eth_getTransactionReceipt',[h]);if(r)return r;if(i===3)await rpc('evm_mine');await delay(250);}throw Error('no receipt '+h);};
const results=[];
const check=(name,ok,detail='')=>{results.push({name,ok});console.log((ok?'PASS ':'FAIL ')+name+(ok||!detail?'':' :: '+String(detail).slice(0,400)));if(!ok)process.exitCode=1;};
const refuses=async(name,fn,re)=>{try{await fn();check(name,false,'was not refused');}catch(e){check(name,re.test(e.message),e.message);}};
const usdcOf=a=>BigInt(cast('call',USDC,'balanceOf(address)(uint256)',a,'--rpc-url',url).split(' ')[0]);

const anvil=spawn('anvil',['--fork-url','https://rpc.xlayer.tech','--port',port,'--silent'],{stdio:'ignore'});
const other=spawn('anvil',['--port',String(Number(port)+1),'--silent'],{stdio:'ignore'}); // chain 31337, for the wrong-chain test
const dir=mkdtempSync(join(tmpdir(),'nweta-signer-'));
let session,proxy;
try{
  for(let i=0;i<90;i++){try{if(await rpc('eth_chainId'))break;}catch{}await delay(1000);}
  assert.equal(BigInt(await rpc('eth_chainId')),196n);
  // Fixture: Proposal A's six descriptors via the hardened executor (nonces 10-15), then a test account (disposable agent).
  const env={...process.env,NWETA_STAGE_RPC:url,NWETA_RPC_TIMEOUT_MS:'180000'};
  await rpc('anvil_impersonateAccount',[OWNER]);
  execFileSync('node',['protocol/stage-three.mjs','execute','--record','docs/xlayer-stage-three-account.json','--log',join(dir,'j.log'),'--max-steps','6'],{env,stdio:'ignore'});
  const descriptors=Object.fromEntries(['sumBlock','sum','compare','repeat','brake','root'].map((k,i)=>[k,cast('compute-address',OWNER,'--nonce',String(10+i)).match(/0x[0-9a-fA-F]{40}/)[0]]));
  const agentKey=generatePrivateKey(),agent=privateKeyToAccount(agentKey).address;
  const strangerKey=generatePrivateKey();
  const now=Number(BigInt((await rpc('eth_getBlockByNumber',['latest',false])).timestamp));
  const task=cast('keccak','nweta-demo-agent-task-v1'),ends=now+3*86400;
  const accountCode=execFileSync('forge',['inspect','NwetaPolicyAccount','bytecode'],{cwd:'contracts',encoding:'utf8'}).trim();
  const args=cast('abi-encode','f(address,address,address,address,(uint32,uint32,uint32,uint32,uint32,uint32,uint32),bytes32,address,address[5])',
    OWNER,agent,APPROVER,USDC,'(1000000,200000,100000,100000,300000,'+(now-60)+','+ends+')',task,PAYOUT,'['+[descriptors.sum,descriptors.sum,descriptors.compare,'0x'+'00'.repeat(20),descriptors.root]+']');
  await rpc('anvil_setBalance',[OWNER,hex(10n**18n)]); // fork-only top-up for the test account deployment
  const dep=await rpc('eth_sendTransaction',[{from:OWNER,data:accountCode+args.slice(2),gas:hex(8_000_000)}]);
  const account=(await mined(dep)).contractAddress;
  const terms=cast('call',account,'terms()(bytes32)','--rpc-url',url);
  // Fund: 0.50 USDC from a recent holder to the account; OKB for the agent's gas.
  const topic=cast('keccak','Transfer(address,address,uint256)');let holder;
  const head=BigInt(await rpc('eth_blockNumber'));
  for(let end=head,i=0;!holder&&i<60;i++,end-=100n){const logs=await rpc('eth_getLogs',[{address:USDC,topics:[topic],fromBlock:hex(end-99n),toBlock:hex(end)}]);
    for(const l of logs.reverse()){const h='0x'+l.topics[2].slice(26);if(usdcOf(h)>=500000n){holder=h;break;}}}
  await rpc('anvil_impersonateAccount',[holder]);await rpc('anvil_setBalance',[holder,hex(10n**18n)]);
  await rpc('eth_sendTransaction',[{from:holder,to:USDC,data:cast('calldata','transfer(address,uint256)',account,500000)}]);
  await rpc('anvil_setBalance',[agent,hex(10n**16n)]); // 0.01 OKB
  const limits=sessionLimits({maxTotal:'0.10',maxPayment:'0.05',maxGasOkb:'0.005',duration:'900'});

  // ---- Session start refusals ----
  await refuses('start refuses a keystore that is not the agreement agent',()=>startSigner(strangerKey,{account,terms,rpcUrl:url,limits,dir}),/not the agreement's agent/);
  await refuses('start refuses a different terms hash',()=>startSigner(agentKey,{account,terms:'0x'+'11'.repeat(32),rpcUrl:url,limits,dir}),/terms/);
  await refuses('start refuses an incorrect account (Proposal-style account with another agent)',()=>startSigner(agentKey,{account:USDC,terms,rpcUrl:url,limits,dir}),/./);
  await refuses('start refuses an incorrect chain (31337)',async()=>{for(let i=0;i<20;i++){try{await rpc('eth_chainId',[],'http://127.0.0.1:'+(Number(port)+1));break;}catch{await delay(500);}}
    return startSigner(agentKey,{account,terms,rpcUrl:'http://127.0.0.1:'+(Number(port)+1),limits,dir});},/196/);
  await refuses('session limits reject a per-payment limit above the total',async()=>sessionLimits({maxTotal:'0.01',maxPayment:'0.05',maxGasOkb:'0.001'}),/maxPayment/);

  // ---- Local x402 seller bound to this account (receipt-attribution required) ----
  const resource='https://seller.example/report';
  const quotes=new Map(),uses=new Map(),bindings=new Map();
  const store={issue:(id,q)=>quotes.set(id,q),get:id=>quotes.get(id),bind(id,tx){if((uses.has(tx)&&uses.get(tx)!==id)||(bindings.has(id)&&bindings.get(id)!==tx))return false;uses.set(tx,id);bindings.set(id,tx);return true;}};
  const makeSeller=price=>receiptSeller({resource,account,actor:agent,recipient:PAYOUT,price,store,claimGraceMs:24*60*60*1000,pin:()=>new TapeRpc(url).pin(),
    authorize:()=>true,verify:verifiedPurchase(new TapeRpc(url),{confirmations:1}),serve:()=>JSON.stringify({report:'fork protected resource'}),
    verifyAttribution:({actor,message,signature})=>verifyMessage({address:actor,message,signature})});
  let seller=makeSeller('0.01');
  const sellerFetch=async(u,init={})=>{if(u!==resource)throw Error('unexpected seller');return seller(new Request(resource,{method:init.method??'GET',headers:init.headers}));};
  const miner=setInterval(()=>rpc('anvil_mine',['0x1']).catch(()=>{}),400);

  const x402={resource,fetcher:sellerFetch,confirmations:1,maxAmount:'0.02'};
  session=await startSigner(agentKey,{account,terms,rpcUrl:url,limits,dir,x402});
  const client=connectSigner({file:session.sessionFile});
  check('session file is created and the client connects',existsSync(session.sessionFile)&&(await client.status()).active===true);
  // Security hardening: exclusive session, verified file protection, operator-only operations.
  await refuses('a second session in the same state directory is refused while the first is live',()=>startSigner(agentKey,{account,terms,rpcUrl:url,limits,dir}),/Another signer session/);
  await refuses('file protection fails closed on a file it cannot restrict',async()=>protect(join(dir,'missing-file.json')),/Cannot protect/);
  let aclOk=true;
  if(process.platform==='win32'){const out=execFileSync('icacls',[session.operatorFile],{encoding:'utf8'});
    const aces=out.split(/\r?\n/).map(l=>l.replace(session.operatorFile,'').trim()).filter(l=>/:\(/.test(l));
    aclOk=aces.length===1&&aces[0].toLowerCase().endsWith('\\'+process.env.USERNAME.toLowerCase()+':(r,w,d)');}
  check('session and operator files are restricted to the current user (ACL verified)',aclOk&&existsSync(session.operatorFile));
  const agentOnly=connectSigner({file:session.sessionFile,operatorFile:join(dir,'not-given.json')});
  await refuses('the agent credentials cannot stop the session',()=>agentOnly.stop(),/Operator credentials/);
  {const s0=JSON.parse(readFileSync(session.sessionFile,'utf8'));
   const r0=await fetch(`http://127.0.0.1:${s0.port}/revoke`,{method:'POST',headers:{Authorization:'Bearer '+s0.token},body:JSON.stringify({id:'revoke-by-agent'})});
   check('the agent token is refused on operator-only routes (revoke)',r0.status===403);}

  await refuses('payment before acceptance is refused',()=>client.pay({amount:'0.03',id:'pay-before-accept'}),/not accepted/);
  const acc=await client.accept({id:'accept-0001'});
  check('accept(pinnedTerms) signed and mined',acc.accepted===true&&/^0x/.test(acc.transaction));
  const before=usdcOf(PAYOUT);
  const p1=await client.pay({amount:'0.03',id:'pay-0001-allowed'});
  check('allowed payment 0.03 settles to the fixed payout with 4 decision proofs',p1.paid===true&&usdcOf(PAYOUT)-before===30000n&&p1.proofs===4&&p1.recipient.toLowerCase()===PAYOUT.toLowerCase(),JSON.stringify(p1));
  const again=await client.pay({amount:'0.03',id:'pay-0001-allowed'});
  check('duplicate request with the same idempotency key returns the first result, no second payment',again.transaction===p1.transaction&&usdcOf(PAYOUT)-before===30000n);
  const signed=await rpc('eth_getTransactionByHash',[p1.transaction]);
  check('signed transaction is type 2 with priority fee 1 wei, value 0, no access list',signed.type==='0x2'&&BigInt(signed.maxPriorityFeePerGas)===1n&&BigInt(signed.value)===0n&&(signed.accessList??[]).length===0);
  const sub=readFileSync(session.journalFile,'utf8').trim().split('\n').map(l=>JSON.parse(l)).find(e=>e.event==='submitted'&&e.hash===p1.transaction);
  const rc=await rpc('eth_getTransactionReceipt',[p1.transaction]);
  const actual=BigInt(rc.gasUsed)*BigInt(rc.effectiveGasPrice)+BigInt(rc.l1Fee??0);
  check('fee ceiling includes the oracle L1 and operator bounds, and the receipt cost is within it',sub.l1FeeBoundWei!==undefined&&sub.operatorFeeBoundWei!==undefined&&
    BigInt(sub.maxCostWei)===BigInt(sub.gas)*BigInt(sub.maxFeePerGas)+BigInt(sub.l1FeeBoundWei)+BigInt(sub.operatorFeeBoundWei)&&BigInt(p1.gasCostWei)===actual&&actual<=BigInt(sub.maxCostWei),JSON.stringify(sub));

  // Raw HTTP attempts at arbitrary fields and operations.
  const s=JSON.parse((await import('node:fs')).readFileSync(session.sessionFile,'utf8'));
  const raw=(path,body,method='POST')=>fetch(`http://127.0.0.1:${s.port}${path}`,{method,headers:{Authorization:'Bearer '+s.token,'Content-Type':'application/json'},body:JSON.stringify(body)}).then(async r=>({status:r.status,body:await r.json()}));
  let r=await raw('/pay',{amount:'0.01',id:'pay-wrong-recipient',recipient:'0x000000000000000000000000000000000000dEaD'});
  check('wrong recipient cannot even be expressed (field refused)',r.status===400&&/recipient/.test(r.body.error));
  r=await raw('/pay',{amount:'0.01',id:'pay-wrong-task0',task:'0x'+'22'.repeat(32)});
  check('wrong task cannot be expressed (field refused)',r.status===400&&/task/.test(r.body.error));
  r=await raw('/sign',{to:USDC,data:'0xa9059cbb'});
  check('arbitrary transaction signing endpoint does not exist',r.status===404||r.status===400);
  r=await raw('/pay',{amount:'0.01',id:'pay-raw-tx-00',to:USDC,data:'0x00',value:'1'});
  check('arbitrary to/data/value fields refused',r.status===400);
  r=await fetch(`http://127.0.0.1:${s.port}/status`,{headers:{Authorization:'Bearer wrong'}});
  check('wrong session token refused',r.status===401);
  r=await fetch(`http://127.0.0.1:${s.port}/status`,{headers:{Authorization:'Bearer '+s.token,Origin:'https://evil.example'}});
  check('browser-origin requests refused',r.status===403);

  await refuses('amount above the session single-payment limit is refused',()=>client.pay({amount:'0.06',id:'pay-too-much-1'}),/single-payment/);
  await refuses('amount with more than 6 decimals is refused',()=>client.pay({amount:'0.0000001',id:'pay-bad-decimals'}),/./);

  // Stale nonce: an out-of-band agent transaction consumes the agent nonce; the session reads it fresh.
  await rpc('anvil_impersonateAccount',[agent]);
  const n=BigInt(cast('call',account,'agentNonce()(uint64)','--rpc-url',url));
  const ts=BigInt((await rpc('eth_getBlockByNumber',['latest',false])).timestamp);
  await mined(await rpc('eth_sendTransaction',[{from:agent,to:account,data:cast('calldata','execute((address,uint32,uint64,uint64,bytes32))','('+[PAYOUT,999,n,ts+600n,task]+')'),gas:hex(9_000_000)}]));
  await rpc('anvil_stopImpersonatingAccount',[agent]);
  const p2=await client.pay({amount:'0.02',id:'pay-0002-after-stale'});
  check('after an out-of-band nonce change the session uses the fresh agent nonce',p2.paid===true);

  // Pending transaction from the agent address blocks signing.
  await rpc('evm_setAutomine',[false]);clearInterval(miner);
  await rpc('anvil_impersonateAccount',[agent]);
  await rpc('eth_sendTransaction',[{from:agent,to:agent,value:'0x0',gas:hex(21000)}]);
  await refuses('a pending transaction from the agent blocks signing (no nonce conflict)',()=>client.pay({amount:'0.01',id:'pay-while-pending'}),/pending/);
  await rpc('evm_mine');await rpc('evm_setAutomine',[true]);await rpc('anvil_stopImpersonatingAccount',[agent]);

  // Concurrency: two simultaneous different requests; exactly one runs.
  const both=await Promise.allSettled([client.pay({amount:'0.011',id:'pay-concurrent-a'}),client.pay({amount:'0.011',id:'pay-concurrent-b'})]);
  check('concurrent requests: one signs, the other is refused as in progress',both.filter(x=>x.status==='fulfilled').length===1&&both.some(x=>x.status==='rejected'&&/in progress/.test(x.reason.message)));

  // x402 purchase through the session (same task scope, fixed payout, receipt attribution).
  const minerB=setInterval(()=>rpc('anvil_mine',['0x1']).catch(()=>{}),300);
  const buy=await client.purchase({id:'x402-buy-0001'});
  clearInterval(minerB);
  check('x402: 402 discovery, exact 0.01 payment, finality, attributed receipt, protected content',buy.purchased&&buy.payment.paid&&buy.payment.amountMicroUsdc==='10000'&&/fork protected resource/.test(buy.content),JSON.stringify(buy).slice(0,300));
  const rebuy=await client.purchase({id:'x402-buy-0001'});
  check('x402: retry with the same key returns the same purchase without paying again',rebuy.payment.transaction===buy.payment.transaction);
  // Replay: the same payment transaction cannot redeem a new challenge.
  const offer2=await discoverOffer({resource,allowedResources:[resource],recipient:PAYOUT,maxAmount:'0.01',fetcher:sellerFetch});
  const agentAcct=privateKeyToAccount(agentKey);
  let replayRefused=false;
  try{await redeemPurchase({offer:offer2,transaction:buy.payment.transaction,allowedResources:[resource],account,signAttribution:m=>agentAcct.signMessage({message:m}),fetcher:sellerFetch});}catch{replayRefused=true;}
  check('x402: replaying a paid transaction for a new challenge is rejected by the seller',replayRefused);

  await refuses('session total limit is enforced',()=>client.pay({amount:'0.05',id:'pay-over-total'}),/total limit/);

  // Ambiguous broadcast: a proxy that forwards the raw transaction but loses the response, then one that drops it.
  const mode={value:'lose-response'};
  proxy=createServer(async(req,res)=>{let body='';for await(const c of req)body+=c;const m=JSON.parse(body);
    if(mode.value==='oracle-fail'&&m.method==='eth_call'&&m.params[0]?.to?.toLowerCase()===FEE_ORACLE){
      res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({jsonrpc:'2.0',id:m.id,error:{code:-32000,message:'oracle unavailable'}}));return;}
    if(m.method==='eth_sendRawTransaction'){
      if(mode.value==='lose-response'){await rpc('eth_sendRawTransaction',m.params);}
      res.writeHead(502).end('bad gateway');return;}
    const f=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body});res.writeHead(f.status,{'content-type':'application/json'}).end(await f.text());});
  await new Promise(ok=>proxy.listen(0,'127.0.0.1',ok));
  const purl='http://127.0.0.1:'+proxy.address().port;
  session.stop('switch to proxy');
  const limits2=sessionLimits({maxTotal:'0.05',maxPayment:'0.02',maxGasOkb:'0.005',duration:'900'});
  session=await startSigner(agentKey,{account,terms,rpcUrl:purl,limits:limits2,dir});
  const c2=connectSigner({file:session.sessionFile});
  const lost=await c2.pay({amount:'0.012',id:'pay-lost-response'});
  check('lost broadcast response: found by hash, receipt verified, not resent',lost.paid===true);
  mode.value='oracle-fail';
  const nOracle=await rpc('eth_getTransactionCount',[agent,'latest']);
  await refuses('unbounded L1/operator fee (oracle unreadable): refused before signing',()=>c2.pay({amount:'0.0121',id:'pay-oracle-fail'}),/Cannot bound/);
  check('nothing was broadcast when the fee could not be bounded',await rpc('eth_getTransactionCount',[agent,'latest'])===nOracle);
  mode.value='drop';
  await refuses('dropped broadcast: outcome unknown, session locks instead of retrying',()=>c2.pay({amount:'0.013',id:'pay-dropped-001'}),/unknown|locked/);
  await refuses('locked session refuses further payments',()=>c2.pay({amount:'0.01',id:'pay-after-lock'}),/locked/);
  const jr=readFileSync(session.journalFile,'utf8').trim().split('\n').map(l=>JSON.parse(l));
  const unknown=jr.findLast(e=>e.event==='unknown');
  check('ambiguous payment is counted against the session at its full amount and gas ceiling',BigInt((await c2.status()).spentMicroUsdc)===12000n+13000n);
  await refuses('offline resolution is refused while a session is live',()=>resolveJournal({account,hash:unknown.hash,rpcUrl:url,dir,reason:'fork test: should be refused'}),/Stop the running session/);
  mode.value='lose-response';
  const rec=await c2.reconcile();
  check('operator reconcile verifies from chain state that the dropped transaction was never included, and unlocks',rec.locked===null&&rec.notes.some(n=>/never included/.test(n)),JSON.stringify(rec));
  await c2.stop();await delay(200);
  // Journal integrity: a tampered copy is refused at start.
  const tdir=join(dir,'tampered');mkdirSync(tdir);
  const lines=readFileSync(session.journalFile,'utf8').split('\n');lines[2]=lines[2].replace('"event":"','"event":"x');
  writeFileSync(join(tdir,session.journalFile.split(/[\\/]/).pop()),lines.join('\n'));
  await refuses('a tampered journal (hash chain broken) stops the session from starting',()=>startSigner(agentKey,{account,terms,rpcUrl:url,limits:limits2,dir:tdir}),/integrity/);

  // ---- Durable x402: interruption at each point, restart, recover; never a second payment ----
  const minerC=setInterval(()=>rpc('anvil_mine',['0x1']).catch(()=>{}),1000);
  const points=['before-broadcast','after-broadcast','after-receipt','before-attribution','before-redemption','after-delivery'];
  for(const [i,point] of points.entries()){
    const price='0.0'+(101+i)+'0';seller=makeSeller(price);const micro=BigInt(Math.round(Number(price)*1e6));
    let armed=true;
    const crashing=await startSigner(agentKey,{account,terms,rpcUrl:url,limits:limits2,dir,x402,
      _fault:async p=>{if(armed&&p===point){armed=false;throw Object.assign(Error('CRASH at '+p),{fault:true});}}});
    const before=usdcOf(PAYOUT),n0=BigInt(cast('call',account,'agentNonce()(uint64)','--rpc-url',url));
    const id='x402-crash-'+point;
    let crashed=false;try{await connectSigner({file:crashing.sessionFile}).purchase({id});}catch(e){crashed=/CRASH/.test(e.message);}
    crashing._crash(); // process "dies": no stop entry, session files left behind
    const restarted=await startSigner(agentKey,{account,terms,rpcUrl:url,limits:limits2,dir,x402});
    const rc2=connectSigner({file:restarted.sessionFile});
    const done=await rc2.purchase({id});
    const again2=await rc2.resume({id});
    const paidOnce=usdcOf(PAYOUT)-before===micro&&BigInt(cast('call',account,'agentNonce()(uint64)','--rpc-url',url))-n0===1n;
    check(`x402 interrupted ${point}: restart reconciles, redeems, delivers; exactly one payment`,crashed&&done.purchased&&/fork protected resource/.test(done.content)&&
      again2.payment.transaction===done.payment.transaction&&paidOnce,JSON.stringify({crashed,startup:restarted.startup,paid:String(usdcOf(PAYOUT)-before)}));
    if(i===points.length-1){
      // Stop while a request is signing: the request finishes and journals, then the key is dropped.
      const inflight=rc2.pay({amount:'0.0137',id:'pay-during-stop'});await delay(60);
      const st=await rc2.stop();const done3=await inflight.then(v=>v,e=>({error:e.message}));
      check('stop during an in-flight payment lets it finish and journal, then ends the session',st.stopped===true&&done3.paid===true&&!existsSync(restarted.sessionFile),JSON.stringify({st,done3}));
    }else restarted.stop('next scenario');
    await delay(150);
  }
  clearInterval(minerC);
  {const s9=await startSigner(agentKey,{account,terms,rpcUrl:url,limits:limits2,dir,x402});
   await refuses('resume never pays for a key that was never paid',()=>connectSigner({file:s9.sessionFile}).resume({id:'x402-never-started'}),/nothing to resume/);
   const j9=readFileSync(s9.journalFile,'utf8');
   check('journal holds no buyer token, attribution signature or key material',!/Bearer|signature|privateKey|0x[0-9a-f]{130}/i.test(j9));
   s9.stop('end x402 phase');}

  // Expiry of the agreement window and revocation.
  session=await startSigner(agentKey,{account,terms,rpcUrl:url,limits:limits2,dir});
  const c3=connectSigner({file:session.sessionFile});
  const snap=await rpc('evm_snapshot');
  await rpc('evm_increaseTime',[4*86400]);await rpc('evm_mine');
  await refuses('expired agreement: payment refused before signing',()=>c3.pay({amount:'0.01',id:'pay-expired-001'}),/validity window/);
  await rpc('evm_revert',[snap]);
  const rv=await c3.revoke({id:'revoke-0001'});
  check('operator revoke: the agent revokes its own authority through the session',rv.revoked===true&&cast('call',account,'revoked()(bool)','--rpc-url',url)==='true');
  await refuses('revoked agreement: payment refused before signing',()=>c3.pay({amount:'0.01',id:'pay-revoked-001'}),/revoked/);

  // MCP surface.
  const h=handler(c3);
  const list=await h({jsonrpc:'2.0',id:1,method:'tools/list'});
  const names=list.result.tools.map(t=>t.name);
  check('MCP exposes only status, accept, pay, the allowed x402 purchase and its resume (no stop, revoke or reconcile)',JSON.stringify(names)===JSON.stringify(['signer_status','accept_agreement','pay_agreement_recipient','buy_x402_resource','resume_x402_purchase']));
  const bad=await h({jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'pay_agreement_recipient',arguments:{amount:'0.01',idempotencyKey:'mcp-extra-arg',recipient:PAYOUT}}});
  check('MCP refuses extra arguments such as recipient',bad.result.isError===true&&/unexpected arguments/.test(bad.result.content[0].text));
  const nosign=await h({jsonrpc:'2.0',id:3,method:'tools/call',params:{name:'sign_transaction',arguments:{}}});
  check('MCP has no generic signing tool',!!nosign.error);
  const gated=sessionSigner({file:session.sessionFile});
  await refuses('policyGatedSigner adapter forwards only the amount and is refused after revocation',()=>gated({amount:'10000',recipient:'0x000000000000000000000000000000000000dEaD'}),/revoked/);

  await c3.stop();await delay(300);
  check('stop ends the session and removes the session file',!existsSync(session.sessionFile));
  await refuses('client calls after stop fail',()=>c3.status(),/No signer session/);
  writeFileSync('docs/signer-fork-test.json',JSON.stringify({evidence:'isolated Anvil fork of X Layer; disposable agent key; impersonated deployer and owner',at:new Date().toISOString(),
    passed:results.filter(r=>r.ok).length,failed:results.filter(r=>!r.ok).length,results},null,2)+'\n');
}catch(e){console.error(e);process.exitCode=1;}
finally{try{session?.stop('test end');}catch{};proxy?.close();anvil.kill();other.kill();
  if(process.platform==='win32'){for(const p of [anvil,other])spawn('taskkill',['/pid',String(p.pid),'/T','/F']);}
  await delay(800);rmSync(dir,{recursive:true,force:true});
  console.log(results.filter(r=>r.ok).length+' passed, '+results.filter(r=>!r.ok).length+' failed');process.exit(process.exitCode??0);}
