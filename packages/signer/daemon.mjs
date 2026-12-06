// Nweta restricted local signer: an operator-started session that holds one decrypted agent key in
// memory and signs only three things for one pinned d8 agreement account:
//   accept(pinnedTerms), execute(intent to the agreement's payout under its taskScope), and the
//   exact x402 receipt-attribution message for an operator-allowed resource.
// Every request re-reads chain state, rebuilds the calldata itself, simulates it, checks the session's
// spending, gas and time limits, signs, decodes its own signed bytes, broadcasts once and journals.
// A request whose outcome is ambiguous locks the session until the operator resolves it.
import {createServer} from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {appendFileSync,existsSync,mkdirSync,readFileSync,rmSync,writeFileSync,chmodSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {dirname,join} from 'node:path';
import {homedir} from 'node:os';
import {privateKeyToAccount} from 'viem/accounts';
import {parseTransaction,recoverTransactionAddress,keccak256,toHex} from 'viem';
import {inspectAgreement,ACCEPT_SELECTOR,REVOKE_SELECTOR} from '@nweta/policy-sdk/agreement';
import {encodeExecute} from '@nweta/policy-sdk/intent';
import {amountUnits} from '@nweta/policy-sdk';
import {discoverOffer,redeemPurchase,attributionMessage} from '@nweta/policy-sdk/x402';

export const PAYMENT_DECISION=keccak256(toHex('PaymentDecision(bytes32,address,address,uint32,bool)'));
export const DECISION_PROOF=keccak256(toHex('DecisionProof(bytes32,address,bytes,bytes,bytes,bytes)'));
const lower=a=>String(a).toLowerCase();
const isAddr=a=>/^0x[0-9a-fA-F]{40}$/.test(a??'');

export function stateDir(){
  const base=process.platform==='win32'?(process.env.LOCALAPPDATA??join(homedir(),'AppData','Local')):join(homedir(),'.local','state');
  return join(base,'Nweta');
}
export const sessionPath=(dir=stateDir())=>join(dir,'signer-session.json');

/** Restrict a file to the current user (Windows ACL or POSIX 0600). */
export function protect(file){
  if(process.platform==='win32'){
    try{execFileSync('icacls',[file,'/inheritance:r','/grant:r',`${process.env.USERNAME}:(R,W,D)`],{stdio:'ignore'});}catch{}
  }else chmodSync(file,0o600);
}

/** Session limits, validated. Amounts are decimal USDC; gas in OKB; duration in seconds. */
export function sessionLimits(o){
  const micro=v=>BigInt(amountUnits(String(v)));
  const wei=v=>{if(!/^\d+(\.\d{1,18})?$/.test(String(v)))throw Error('Invalid OKB amount');const [i,f='']=String(v).split('.');return BigInt(i)*10n**18n+BigInt((f+'0'.repeat(18)).slice(0,18));};
  const limits={maxTotal:micro(o.maxTotal),maxPayment:micro(o.maxPayment),maxGasWei:wei(o.maxGasOkb),
    maxFeePerGas:BigInt(o.maxFeePerGasWei??'100000000'),duration:Number(o.duration??3600)};
  if(limits.maxTotal<=0n||limits.maxPayment<=0n||limits.maxPayment>limits.maxTotal)throw Error('maxPayment must be positive and at most maxTotal');
  if(limits.maxGasWei<=0n||limits.maxGasWei>10n**16n)throw Error('Gas budget must be positive and at most 0.01 OKB');
  if(limits.maxFeePerGas<=0n||limits.maxFeePerGas>10n**9n)throw Error('maxFeePerGas must be at most 1 gwei');
  if(!Number.isInteger(limits.duration)||limits.duration<60||limits.duration>8*3600)throw Error('Duration must be 60 seconds to 8 hours');
  return limits;
}

async function rpcCall(url,method,params=[]){
  const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(30000)});
  const j=await r.json();if(j.error)throw Object.assign(Error(j.error.message),{rpc:j.error});return j.result;
}

/**
 * Start a session. `privateKey` comes from the operator's hidden prompt; it is never written anywhere.
 * opts: {account, terms, rpcUrl, limits, x402:{resource,buyerToken}|undefined, dir, port, onEvent}
 */
export async function startSigner(privateKey,opts){
  const {account,terms,rpcUrl='https://rpc.xlayer.tech',dir=stateDir(),onEvent=()=>{}}=opts;
  if(!isAddr(account))throw Error('Pinned agreement account required');
  if(!/^0x[0-9a-fA-F]{64}$/.test(terms??''))throw Error('Pinned terms hash required (from nweta inspect)');
  const limits=opts.limits;
  let signer=privateKeyToAccount(privateKey);privateKey=undefined;
  const rpc=(m,p)=>rpcCall(rpcUrl,m,p);
  if(BigInt(await rpc('eth_chainId'))!==196n)throw Error('X Layer mainnet (196) or its fork only');
  const initial=await inspectAgreement(account,{rpcUrl});
  if(lower(initial.agent)!==lower(signer.address))throw Error(`This keystore (${signer.address}) is not the agreement's agent (${initial.agent})`);
  if(lower(initial.terms)!==lower(terms))throw Error('The agreement terms differ from the pinned terms hash');
  if(initial.revoked||initial.closed)throw Error('The agreement is revoked or closed');

  mkdirSync(dir,{recursive:true});
  const journalFile=join(dir,`signer-journal-${lower(account)}.log`);
  const journal=e=>{appendFileSync(journalFile,JSON.stringify({t:new Date().toISOString(),...e})+'\n');onEvent(e);};
  const readJournal=()=>existsSync(journalFile)?readFileSync(journalFile,'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l)):[];
  const token=randomBytes(32).toString('hex');
  const expires=Date.now()+limits.duration*1000;
  const session={spent:0n,gasWei:0n,payments:0,locked:null,busy:false,results:new Map()};
  // A previous session's unresolved broadcast blocks this one too.
  const pendingPrior=unresolved(readJournal());
  if(pendingPrior)session.locked=`Unresolved ${pendingPrior.kind} from an earlier session (${pendingPrior.hash??'no hash'}). Check the explorer, then run: nweta-signer resolve`;

  function unresolved(events){
    const open=new Map();
    for(const e of events){if(e.event==='submitted'||e.event==='unknown')open.set(e.id,e);if(['confirmed','failed','resolved','refused'].includes(e.event))open.delete(e.id);}
    return [...open.values()].at(-1);
  }

  async function freshState(){
    if(BigInt(await rpc('eth_chainId'))!==196n)throw Error('Chain is not 196');
    const s=await inspectAgreement(account,{rpcUrl});
    if(lower(s.agent)!==lower(signer.address)||lower(s.terms)!==lower(terms))throw Error('Agreement no longer matches the pinned agent or terms');
    const latest=BigInt(await rpc('eth_getTransactionCount',[signer.address,'latest']));
    const pending=BigInt(await rpc('eth_getTransactionCount',[signer.address,'pending']));
    if(latest!==pending)throw Error('The agent signer has a pending transaction; wait for it');
    const head=await rpc('eth_getBlockByNumber',['latest',false]);
    return {s,txNonce:latest,now:BigInt(head.timestamp),baseFee:BigInt(head.baseFeePerGas??0)};
  }

  function guard(){
    if(!signer)throw Error('Session stopped');
    if(Date.now()>expires){stop('expired');throw Error('Session expired');}
    if(session.locked)throw Error('Session locked: '+session.locked);
  }

  // Signs and broadcasts one transaction to the pinned account whose calldata we built.
  async function send(kind,id,data,st,{simulateDecision}){
    const tx={from:signer.address,to:account,data,value:'0x0'};
    let simulated;
    try{simulated=await rpc('eth_call',[tx,'latest']);}catch(e){throw Error('Simulation reverted: '+e.message);}
    if(simulateDecision&&BigInt(simulated)!==1n)throw Error('Simulation: the agreement would refuse this payment, so nothing was signed');
    const estimate=BigInt(await rpc('eth_estimateGas',[tx,'latest']));
    const gas=(estimate*120n+99n)/100n;
    const priority=1n,maxFee=st.baseFee*2n+priority>limits.maxFeePerGas?limits.maxFeePerGas:st.baseFee*2n+priority;
    if(st.baseFee+priority>maxFee)throw Error('Network base fee is above the session fee ceiling');
    const maxCost=gas*maxFee;
    if(session.gasWei+maxCost>limits.maxGasWei)throw Error('Session gas budget would be exceeded');
    const balance=BigInt(await rpc('eth_getBalance',[signer.address,'latest']));
    if(balance<maxCost)throw Error('The agent signer lacks OKB for gas');
    const request={type:'eip1559',chainId:196,nonce:Number(st.txNonce),to:account,data,value:0n,gas,maxFeePerGas:maxFee,maxPriorityFeePerGas:priority};
    const raw=await signer.signTransaction(request);
    // Decode our own signed bytes before they leave the process.
    const p=parseTransaction(raw);
    const from=await recoverTransactionAddress({serializedTransaction:raw});
    if(p.chainId!==196||lower(p.to)!==lower(account)||p.data!==data||(p.value??0n)!==0n||p.nonce!==Number(st.txNonce)||
       p.gas!==gas||p.maxFeePerGas!==maxFee||lower(from)!==lower(signer.address))throw Error('Signed transaction differs from the request');
    const hash=keccak256(raw);
    journal({event:'submitted',id,kind,hash,nonce:Number(st.txNonce)});
    try{await rpc('eth_sendRawTransaction',[raw]);}
    catch(e){
      // The node may have accepted it anyway. Check by hash before deciding.
      const seen=await rpc('eth_getTransactionByHash',[hash]).catch(()=>null);
      if(!seen){
        // A definite node rejection (and no trace of the hash) is a failure; anything else is ambiguous.
        if(e.rpc&&/insufficient funds|underpriced|invalid|exceeds block gas limit/i.test(e.message)){
          journal({event:'failed',id,kind,hash,reason:e.message});throw Error('Rejected by the node before broadcast: '+e.message);}
        session.locked='broadcast outcome unknown for '+hash;journal({event:'unknown',id,kind,hash,reason:e.message});
        throw Error('Broadcast outcome unknown; session locked. Never retry blindly.');
      }
    }
    let receipt=null;
    for(let i=0;i<90&&!receipt;i++){receipt=await rpc('eth_getTransactionReceipt',[hash]).catch(()=>null);if(!receipt)await new Promise(r=>setTimeout(r,i<5?500:2000));}
    if(!receipt){session.locked='no receipt yet for '+hash;journal({event:'unknown',id,kind,hash,reason:'receipt timeout'});throw Error('No receipt yet for '+hash+'; session locked until resolved.');}
    const cost=BigInt(receipt.gasUsed)*BigInt(receipt.effectiveGasPrice);
    session.gasWei+=cost;
    return {hash,receipt,cost};
  }

  async function pay({amount,id}){
    guard();
    const micro=BigInt(amountUnits(String(amount)));
    if(micro<=0n)throw Error('Amount must be positive');
    if(micro>limits.maxPayment)throw Error('Amount exceeds the session single-payment limit');
    if(session.spent+micro>limits.maxTotal)throw Error('Amount exceeds the session total limit');
    const st=await freshState(),s=st.s;
    if(!s.accepted)throw Error('The agent has not accepted this agreement');
    if(s.revoked||s.closed)throw Error('Agreement revoked or closed');
    if(st.now<BigInt(s.config.starts)||st.now>BigInt(s.config.ends))throw Error('Outside the agreement validity window');
    if(s.agentBrake==='latched')throw Error('The agent financial brake is latched');
    if(micro>BigInt(s.config.cap))throw Error('Amount exceeds the agreement cap');
    if(BigInt(s.agentSpent)+micro>BigInt(s.config.allowance))throw Error('Amount exceeds the remaining agent allowance');
    const intent={recipient:s.agentRecipient,amount:micro,nonce:BigInt(s.agentNonce),deadline:st.now+300n,task:s.taskScope};
    const data=encodeExecute(intent);
    const r=await send('payment',id,data,st,{simulateDecision:true});
    const decision=r.receipt.logs.find(l=>lower(l.address)===lower(account)&&l.topics[0]===PAYMENT_DECISION);
    const paid=decision&&BigInt('0x'+decision.data.slice(66,130))===1n;
    const ok=r.receipt.status==='0x1'&&decision&&lower('0x'+decision.topics[2].slice(26))===lower(signer.address)&&
      lower('0x'+decision.topics[3].slice(26))===lower(s.agentRecipient)&&BigInt('0x'+decision.data.slice(2,66))===micro;
    if(!ok){session.locked='unexpected receipt for '+r.hash;journal({event:'failed',id,kind:'payment',hash:r.hash,reason:'receipt does not match'});throw Error('Receipt does not match the request; session locked');}
    if(paid)session.spent+=micro;session.payments++;
    const result={transaction:r.hash,block:Number(BigInt(r.receipt.blockNumber)),paid,amountMicroUsdc:String(micro),recipient:s.agentRecipient,
      task:s.taskScope,digest:decision.topics[1],proofs:r.receipt.logs.filter(l=>l.topics[0]===DECISION_PROOF).length,gasCostWei:String(r.cost),
      verify:`npx @nweta/cli verify ${r.hash} ${account}`};
    journal({event:'confirmed',id,kind:'payment',hash:r.hash,paid,amount:String(micro)});
    return result;
  }

  async function accept({id}){
    guard();
    const st=await freshState();
    if(st.s.accepted)return {alreadyAccepted:true,terms};
    if(st.s.revoked)throw Error('Agreement revoked');
    const r=await send('accept',id,ACCEPT_SELECTOR+terms.slice(2),st,{simulateDecision:false});
    if(r.receipt.status!=='0x1'){journal({event:'failed',id,kind:'accept',hash:r.hash});throw Error('Acceptance reverted');}
    journal({event:'confirmed',id,kind:'accept',hash:r.hash});
    return {accepted:true,transaction:r.hash,terms};
  }

  // Revocation only reduces authority. Exposed to the operator CLI, not to the MCP tools.
  async function revoke({id}){
    guard();
    const st=await freshState();
    if(st.s.revoked)return {alreadyRevoked:true};
    const r=await send('revoke',id,REVOKE_SELECTOR,st,{simulateDecision:false});
    if(r.receipt.status!=='0x1'){journal({event:'failed',id,kind:'revoke',hash:r.hash});throw Error('Revocation reverted');}
    journal({event:'confirmed',id,kind:'revoke',hash:r.hash});
    return {revoked:true,transaction:r.hash};
  }

  // x402 purchase limited to the operator's configured resource and the agreement's payout.
  async function purchase({id}){
    guard();
    const x=opts.x402;if(!x?.resource)throw Error('No x402 resource was allowed when this session started');
    const s=(await freshState()).s;
    const auth={Authorization:'Bearer '+x.buyerToken};
    // x.fetcher exists only for fork tests that route the configured resource to a local seller.
    const fetcher=x.fetcher??((url,init={})=>fetch(url,{...init,headers:{...(init.headers??{}),...(x.buyerToken?auth:{})}}));
    const offer=await discoverOffer({resource:x.resource,allowedResources:[x.resource],recipient:s.agentRecipient,maxAmount:x.maxAmount??'0.01',fetcher});
    if(BigInt(offer.amount)>limits.maxPayment)throw Error('Seller price exceeds the session limit');
    const decimal=(Number(offer.amount)/1e6).toFixed(6);
    const payment=await pay({amount:decimal,id:id+':pay'});
    if(!payment.paid)throw Error('The agreement refused the purchase payment');
    // Seller requires finality; wait for confirmations before redeeming.
    const want=BigInt(payment.block)+BigInt(x.confirmations??12);
    for(let i=0;i<300&&BigInt(await rpc('eth_blockNumber'))<want;i++)await new Promise(r=>setTimeout(r,2000));
    const expected=attributionMessage({account,url:offer.resource.url,recipient:offer.accepted.payTo,amount:offer.accepted.amount,
      challenge:offer.accepted.extra.challenge,transaction:payment.transaction});
    const signAttribution=async message=>{
      if(message!==expected)throw Error('Attribution message differs from the reviewed purchase');
      return signer.signMessage({message});
    };
    let response;
    for(let attempt=0;attempt<20;attempt++){
      try{response=await redeemPurchase({offer,transaction:payment.transaction,allowedResources:[x.resource],account,signAttribution,fetcher});break;}
      catch(e){if(attempt===19)throw Error('Paid but not yet redeemed: '+e.message+'. Retry redemption with the same transaction; never pay again.');await new Promise(r=>setTimeout(r,6000));}
    }
    const body=await response.text();
    journal({event:'confirmed',id,kind:'x402',hash:payment.transaction,resource:x.resource});
    return {purchased:true,resource:x.resource,payment,content:body.slice(0,2000)};
  }

  function status(){
    return {agent:signer?.address??null,account,terms,chainId:196,active:!!signer&&Date.now()<=expires,locked:session.locked,
      expiresAt:new Date(expires).toISOString(),spentMicroUsdc:String(session.spent),limitMicroUsdc:String(limits.maxTotal),
      maxPaymentMicroUsdc:String(limits.maxPayment),gasSpentWei:String(session.gasWei),gasLimitWei:String(limits.maxGasWei),
      payments:session.payments,x402Resource:opts.x402?.resource??null};
  }

  // One request at a time; identical idempotency keys return the first result instead of paying again.
  async function serial(id,fn){
    if(!/^[A-Za-z0-9:_-]{8,80}$/.test(id??''))throw Error('An idempotency key (8-80 characters) is required');
    if(session.results.has(id))return session.results.get(id);
    if(readJournal().some(e=>e.id===id&&e.event==='confirmed'))throw Error('This idempotency key already completed in an earlier session');
    if(session.busy)throw Error('Another signing request is in progress');
    session.busy=true;
    try{const r=await fn();session.results.set(id,r);return r;}
    finally{session.busy=false;}
  }

  const server=createServer(async(req,res)=>{
    const reply=(code,body)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body));};
    try{
      const given=Buffer.from((req.headers.authorization??'').replace(/^Bearer /,''));const want=Buffer.from(token);
      if(req.headers.host?.split(':')[0]!=='127.0.0.1'||given.length!==want.length||!timingSafeEqual(given,want))return reply(401,{error:'Unauthorized'});
      if(req.headers.origin)return reply(403,{error:'Browser requests are refused'});
      let body='';for await(const c of req){body+=c;if(body.length>4096)return reply(413,{error:'Too large'});}
      const input=body?JSON.parse(body):{};
      const allowed=new Set(['id','amount']);
      for(const k of Object.keys(input))if(!allowed.has(k))return reply(400,{error:'Unexpected field '+k+'; recipient, task, account and gas are fixed by the session'});
      if(req.method==='GET'&&req.url==='/status')return reply(200,status());
      if(req.method==='POST'&&req.url==='/stop'){reply(200,{stopped:true});return stop('requested');}
      if(req.method==='POST'&&req.url==='/pay')return reply(200,await serial(input.id,()=>pay(input)));
      if(req.method==='POST'&&req.url==='/accept')return reply(200,await serial(input.id,()=>accept(input)));
      if(req.method==='POST'&&req.url==='/revoke')return reply(200,await serial(input.id,()=>revoke(input)));
      if(req.method==='POST'&&req.url==='/x402')return reply(200,await serial(input.id,()=>purchase(input)));
      reply(404,{error:'Unknown operation'});
    }catch(e){reply(400,{error:e.message});}
  });
  await new Promise(r=>server.listen(opts.port??0,'127.0.0.1',r));
  const file=sessionPath(dir);
  writeFileSync(file,JSON.stringify({port:server.address().port,token,pid:process.pid,account,agent:signer.address,expires}));
  protect(file);
  const timer=setInterval(()=>{if(Date.now()>expires||!existsSync(file))stop(Date.now()>expires?'expired':'session file removed');},1000);
  journal({event:'session',agent:signer.address,account,expires:new Date(expires).toISOString(),limits:{maxTotal:String(limits.maxTotal),maxPayment:String(limits.maxPayment),maxGasWei:String(limits.maxGasWei)}});
  let stopped=false;
  function stop(reason){
    if(stopped)return;stopped=true;signer=undefined;clearInterval(timer);
    try{rmSync(file,{force:true});}catch{}
    server.close();journal({event:'stopped',reason});
  }
  return {status,stop,port:server.address().port,sessionFile:file,journalFile,resolve:reason=>{session.locked=null;journal({event:'resolved',id:'operator',reason});},
    _internal:{pay,accept,purchase,revoke}};
}

/** Record an operator resolution of an ambiguous broadcast after checking the chain. */
export async function resolveJournal({account,hash,rpcUrl='https://rpc.xlayer.tech',dir=stateDir(),reason}){
  if(!/^0x[0-9a-fA-F]{64}$/.test(hash??''))throw Error('Transaction hash required');
  if((reason??'').length<10)throw Error('Say what you checked (at least 10 characters)');
  const receipt=await rpcCall(rpcUrl,'eth_getTransactionReceipt',[hash]);
  const seen=await rpcCall(rpcUrl,'eth_getTransactionByHash',[hash]);
  if(seen&&!receipt)throw Error('The transaction is pending; wait for it instead of resolving');
  const file=join(dir,`signer-journal-${lower(account)}.log`);
  const events=existsSync(file)?readFileSync(file,'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l)):[];
  const open=events.filter(e=>e.hash===hash&&(e.event==='submitted'||e.event==='unknown'));
  if(!open.length)throw Error('No unresolved entry for this hash');
  appendFileSync(file,JSON.stringify({t:new Date().toISOString(),event:'resolved',id:open.at(-1).id,hash,mined:!!receipt,status:receipt?.status??null,reason})+'\n');
  return {resolved:hash,mined:!!receipt,status:receipt?.status??null};
}
