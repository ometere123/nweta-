// Nweta restricted local signer: an operator-started session that holds one decrypted agent key in
// memory and signs only three things for one pinned d8 agreement account:
//   accept(pinnedTerms), execute(intent to the agreement's payout under its taskScope), and the
//   exact x402 receipt-attribution message for an operator-allowed resource.
// Every request re-reads chain state, rebuilds the calldata itself, simulates it, bounds every X Layer
// fee component, checks the session's spending, gas and time limits, signs, decodes its own signed
// bytes, broadcasts once, verifies the canonical receipt and journals to a hash-chained file.
// A request whose outcome is ambiguous locks the session until it is reconciled from chain state.
//
// Trust boundary: the key is protected from the model's tools, not from the operating-system user.
// Any process running as the same OS user can read the session files and talk to 127.0.0.1. Run the
// agent client in a dedicated account, container or VM; see README "Trust boundary".
import {createServer} from 'node:http';
import {randomBytes,timingSafeEqual,createHash} from 'node:crypto';
import {appendFileSync,existsSync,mkdirSync,readFileSync,rmSync,writeFileSync,chmodSync,openSync,closeSync,statSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {homedir} from 'node:os';
import {privateKeyToAccount} from 'viem/accounts';
import {parseTransaction,recoverTransactionAddress,keccak256,toHex,encodeFunctionData} from 'viem';
import {inspectAgreement,ACCEPT_SELECTOR,REVOKE_SELECTOR} from '@nweta/policy-sdk/agreement';
import {encodeExecute} from '@nweta/policy-sdk/intent';
import {amountUnits} from '@nweta/policy-sdk';
import {discoverOffer,redeemPurchase,attributionMessage} from '@nweta/policy-sdk/x402';

export const PAYMENT_DECISION=keccak256(toHex('PaymentDecision(bytes32,address,address,uint32,bool)'));
export const DECISION_PROOF=keccak256(toHex('DecisionProof(bytes32,address,bytes,bytes,bytes,bytes)'));
/** X Layer (OP Stack) GasPriceOracle predeploy. */
export const FEE_ORACLE='0x420000000000000000000000000000000000000f';
const ORACLE_ABI=[{type:'function',name:'getL1FeeUpperBound',stateMutability:'view',inputs:[{type:'uint256'}],outputs:[{type:'uint256'}]},
  {type:'function',name:'getOperatorFee',stateMutability:'view',inputs:[{type:'uint256'}],outputs:[{type:'uint256'}]}];
const lower=a=>String(a).toLowerCase();
const isAddr=a=>/^0x[0-9a-fA-F]{40}$/.test(a??'');
const sha256=s=>createHash('sha256').update(s).digest('hex');
const ZERO_HASH='0'.repeat(64);

export function stateDir(){
  const base=process.platform==='win32'?(process.env.LOCALAPPDATA??join(homedir(),'AppData','Local')):join(homedir(),'.local','state');
  return join(base,'Nweta');
}
export const sessionPath=(dir=stateDir())=>join(dir,'signer-session.json');
export const operatorPath=(dir=stateDir())=>join(dir,'signer-operator.json');
export const journalPath=(account,dir=stateDir())=>join(dir,`signer-journal-${lower(account)}.log`);

/**
 * Restrict a file to the current user and verify the result. Throws instead of continuing when the
 * restriction cannot be applied or confirmed (Windows ACL via icacls, POSIX mode 0600).
 */
export function protect(file){
  if(!existsSync(file))throw Error('Cannot protect a missing file: '+file);
  if(process.platform==='win32'){
    const user=(process.env.USERDOMAIN?process.env.USERDOMAIN+'\\':'')+process.env.USERNAME;
    if(!process.env.USERNAME)throw Error('USERNAME is not set; cannot restrict '+file);
    try{execFileSync('icacls',[file,'/inheritance:r','/grant:r',`${user}:(R,W,D)`],{stdio:'pipe'});}
    catch(e){throw Error('Could not restrict '+file+' to '+user+': '+String(e.stderr??e.message).trim());}
    const out=execFileSync('icacls',[file],{encoding:'utf8'});
    const aces=out.split(/\r?\n/).map(l=>l.replace(file,'').trim()).filter(l=>/:\(/.test(l));
    if(!aces.length||aces.some(a=>!lower(a).startsWith(lower(user)+':')))
      throw Error('File access is broader than the current user for '+file+': '+aces.join('; '));
  }else{
    chmodSync(file,0o600);
    if((statSync(file).mode&0o077)!==0)throw Error('Could not restrict '+file+' to mode 0600');
  }
}

/** Read a hash-chained journal. Every line names the SHA-256 of the line before it; any break throws. */
export function readJournal(file){
  if(!existsSync(file))return {events:[],head:ZERO_HASH};
  const lines=readFileSync(file,'utf8').split('\n').filter(Boolean);
  let prev=ZERO_HASH;const events=[];
  lines.forEach((line,i)=>{
    let e;try{e=JSON.parse(line);}catch{throw Error(`Journal integrity check failed at line ${i+1} of ${file}: unreadable entry`);}
    if(e.prev!==prev)throw Error(`Journal integrity check failed at line ${i+1} of ${file}: hash chain broken`);
    prev=sha256(line);events.push(e);
  });
  return {events,head:prev};
}
export function appendJournal(file,entry){
  const {head}=readJournal(file);
  appendFileSync(file,JSON.stringify({t:new Date().toISOString(),...entry,prev:head})+'\n');
}
const CLOSING=['confirmed','failed','resolved','refused','reconciled'];
/** Submitted or unknown broadcasts that no later entry closes. */
export function unresolvedEntries(events){
  const open=new Map();
  for(const e of events){if(e.event==='submitted'||e.event==='unknown')open.set(e.id,{...open.get(e.id),...e});if(CLOSING.includes(e.event))open.delete(e.id);}
  return [...open.values()];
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

/** Whether a session described by a session file is still serving. */
async function sessionLive(file){
  let s;try{s=JSON.parse(readFileSync(file,'utf8'));}catch{
    // An empty or torn file younger than 10 s may belong to a session that is still starting.
    try{return Date.now()-statSync(file).mtimeMs<10000;}catch{return false;}
  }
  let alive=false;try{process.kill(s.pid,0);alive=true;}catch(e){alive=e.code==='EPERM';}
  if(!alive)return false;
  try{await fetch(`http://127.0.0.1:${s.port}/status`,{signal:AbortSignal.timeout(2000)});return true;}catch{return false;}
}
/** Create a file exclusively, restrict it, then write it. A stale file from a dead session is replaced. */
async function claimFile(file,content){
  for(let attempt=0;attempt<2;attempt++){
    try{closeSync(openSync(file,'wx',0o600));}
    catch(e){
      if(e.code!=='EEXIST')throw e;
      if(attempt||await sessionLive(file))throw Error('Another signer session is running ('+file+'). Stop it first: nweta-signer stop');
      rmSync(file,{force:true});continue;
    }
    try{protect(file);writeFileSync(file,content,{flag:'r+'});return;}
    catch(e){rmSync(file,{force:true});throw e;}
  }
}

/**
 * Bound the X Layer fee components that are not part of gas × price. Throws (nothing is signed) when
 * the oracle cannot be read. The L1 bound uses the unsigned calldata plus 256 bytes for the
 * signature and envelope, the same convention as the deployment executors.
 */
export async function extraFeeBounds(rpcUrl,data,gas){
  const read=async(functionName,arg)=>BigInt(await rpcCall(rpcUrl,'eth_call',[{to:FEE_ORACLE,data:encodeFunctionData({abi:ORACLE_ABI,functionName,args:[arg]})},'latest']));
  try{return {l1:await read('getL1FeeUpperBound',BigInt((data.length-2)/2+256)),operator:await read('getOperatorFee',gas)};}
  catch(e){throw Error('Cannot bound the X Layer L1 and operator fees ('+e.message+'); nothing was signed');}
}
/** Every fee a receipt charges: execution gas, the L1 data fee and the operator fee. */
export function receiptCost(receipt){
  const gasUsed=BigInt(receipt.gasUsed);
  let cost=gasUsed*BigInt(receipt.effectiveGasPrice)+BigInt(receipt.l1Fee??0);
  if(receipt.operatorFeeScalar!=null||receipt.operatorFeeConstant!=null)
    cost+=gasUsed*BigInt(receipt.operatorFeeScalar??0)/1000000n+BigInt(receipt.operatorFeeConstant??0);
  return cost;
}

/**
 * Start a session. `privateKey` comes from the operator's hidden prompt; it is never written anywhere.
 * opts: {account, terms, rpcUrl, limits, x402:{resource,buyerToken,maxAmount,confirmations}|undefined, dir, port, onEvent}
 */
export async function startSigner(privateKey,opts){
  const {account,terms,rpcUrl='https://rpc.xlayer.tech',dir=stateDir(),onEvent=()=>{}}=opts;
  if(!isAddr(account))throw Error('Pinned agreement account required');
  if(!/^0x[0-9a-fA-F]{64}$/.test(terms??''))throw Error('Pinned terms hash required (from nweta inspect)');
  const limits=opts.limits;
  let signer=privateKeyToAccount(privateKey);privateKey=undefined;
  const rpc=(m,p)=>rpcCall(rpcUrl,m,p);
  // Test-only fault injection: never reachable over HTTP or MCP.
  const fault=async point=>{if(opts._fault)await opts._fault(point);};
  if(BigInt(await rpc('eth_chainId'))!==196n)throw Error('X Layer mainnet (196) or its fork only');
  const initial=await inspectAgreement(account,{rpcUrl});
  if(lower(initial.agent)!==lower(signer.address))throw Error(`This keystore (${signer.address}) is not the agreement's agent (${initial.agent})`);
  if(lower(initial.terms)!==lower(terms))throw Error('The agreement terms differ from the pinned terms hash');
  if(initial.revoked||initial.closed)throw Error('The agreement is revoked or closed');

  mkdirSync(dir,{recursive:true});
  const journalFile=journalPath(account,dir);
  readJournal(journalFile); // integrity check before anything else
  const journal=e=>{appendJournal(journalFile,e);onEvent(e);};
  const events=()=>readJournal(journalFile).events;
  const agentToken=randomBytes(32).toString('hex'),operatorToken=randomBytes(32).toString('hex');
  const expires=Date.now()+limits.duration*1000;
  const session={spent:0n,gasWei:0n,payments:0,locked:null,busy:false,results:new Map()};
  let stopped=false;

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
    if(stopped||!signer)throw Error('Session stopped');
    if(Date.now()>expires){stop('expired');throw Error('Session expired');}
    if(session.locked)throw Error('Session locked: '+session.locked);
  }

  /** The receipt is for our transaction, from the agent, to the pinned account, in a canonical block. */
  async function verifyReceipt(hash,receipt){
    if(lower(receipt.transactionHash)!==lower(hash)||lower(receipt.from)!==lower(initial.agent)||lower(receipt.to)!==lower(account))
      throw Error('Receipt does not belong to this transaction');
    const block=await rpc('eth_getBlockByNumber',[receipt.blockNumber,false]);
    if(block?.hash!==receipt.blockHash)throw Error('Receipt block is not canonical (reorganised?)');
    return {cost:receiptCost(receipt)};
  }

  /** Decode the PaymentDecision for a payment receipt; null when it does not match the request. */
  function paymentResult(hash,receipt,micro,recipient,cost){
    const decision=receipt.logs.find(l=>lower(l.address)===lower(account)&&l.topics[0]===PAYMENT_DECISION);
    if(receipt.status!=='0x1'||!decision||lower('0x'+decision.topics[2].slice(26))!==lower(initial.agent)||
       lower('0x'+decision.topics[3].slice(26))!==lower(recipient)||BigInt('0x'+decision.data.slice(2,66))!==micro)return null;
    return {transaction:hash,block:Number(BigInt(receipt.blockNumber)),paid:BigInt('0x'+decision.data.slice(66,130))===1n,amountMicroUsdc:String(micro),
      recipient,task:initial.taskScope,digest:decision.topics[1],proofs:receipt.logs.filter(l=>l.topics[0]===DECISION_PROOF).length,
      gasCostWei:String(cost),verify:`npx @nweta/cli verify ${hash} ${account}`};
  }

  // Signs and broadcasts one transaction to the pinned account whose calldata we built.
  async function send(kind,id,data,st,{simulateDecision,extra={}}){
    const tx={from:signer.address,to:account,data,value:'0x0'};
    let simulated;
    try{simulated=await rpc('eth_call',[tx,'latest']);}catch(e){throw Error('Simulation reverted: '+e.message);}
    if(simulateDecision&&BigInt(simulated)!==1n)throw Error('Simulation: the agreement would refuse this payment, so nothing was signed');
    const estimate=BigInt(await rpc('eth_estimateGas',[tx,'latest']));
    const gas=(estimate*120n+99n)/100n;
    const priority=1n,maxFee=st.baseFee*2n+priority>limits.maxFeePerGas?limits.maxFeePerGas:st.baseFee*2n+priority;
    if(st.baseFee+priority>maxFee)throw Error('Network base fee is above the session fee ceiling');
    const fees=await extraFeeBounds(rpcUrl,data,gas);
    const maxCost=gas*maxFee+fees.l1+fees.operator;
    if(session.gasWei+maxCost>limits.maxGasWei)throw Error('Session gas budget would be exceeded');
    const balance=BigInt(await rpc('eth_getBalance',[signer.address,'latest']));
    if(balance<maxCost)throw Error('The agent signer lacks OKB for gas');
    const request={type:'eip1559',chainId:196,nonce:Number(st.txNonce),to:account,data,value:0n,gas,maxFeePerGas:maxFee,maxPriorityFeePerGas:priority};
    const raw=await signer.signTransaction(request);
    // Decode our own signed bytes before they leave the process.
    const p=parseTransaction(raw);
    const from=await recoverTransactionAddress({serializedTransaction:raw});
    if(p.type!=='eip1559'||p.chainId!==196||lower(p.to)!==lower(account)||p.data!==data||(p.value??0n)!==0n||p.nonce!==Number(st.txNonce)||
       p.gas!==gas||p.maxFeePerGas!==maxFee||p.maxPriorityFeePerGas!==priority||(p.accessList?.length??0)!==0||
       p.authorizationList?.length||lower(from)!==lower(signer.address))throw Error('Signed transaction differs from the request');
    const hash=keccak256(raw);
    session.gasWei+=maxCost; // reserved at the ceiling until the receipt shows the actual cost
    journal({event:'submitted',id,kind,hash,nonce:Number(st.txNonce),gas:String(gas),maxFeePerGas:String(maxFee),
      maxPriorityFeePerGas:String(priority),l1FeeBoundWei:String(fees.l1),operatorFeeBoundWei:String(fees.operator),maxCostWei:String(maxCost),...extra});
    await fault('before-broadcast');
    try{await rpc('eth_sendRawTransaction',[raw]);}
    catch(e){
      // The node may have accepted it anyway. Check by hash before deciding.
      const seen=await rpc('eth_getTransactionByHash',[hash]).catch(()=>null);
      if(!seen){
        // A definite node rejection (and no trace of the hash) is a failure; anything else is ambiguous.
        if(e.rpc&&/insufficient funds|underpriced|invalid|exceeds block gas limit/i.test(e.message)){
          session.gasWei-=maxCost;
          journal({event:'failed',id,kind,hash,reason:e.message});throw Error('Rejected by the node before broadcast: '+e.message);}
        session.locked='broadcast outcome unknown for '+hash;journal({event:'unknown',id,kind,hash,reason:e.message});
        throw Object.assign(Error('Broadcast outcome unknown; session locked until reconciled. Never retry blindly.'),{ambiguous:true});
      }
    }
    await fault('after-broadcast');
    let receipt=null;
    for(let i=0;i<90&&!receipt;i++){receipt=await rpc('eth_getTransactionReceipt',[hash]).catch(()=>null);if(!receipt)await new Promise(r=>setTimeout(r,i<5?500:2000));}
    if(!receipt){session.locked='no receipt yet for '+hash;journal({event:'unknown',id,kind,hash,reason:'receipt timeout'});
      throw Object.assign(Error('No receipt yet for '+hash+'; session locked until reconciled.'),{ambiguous:true});}
    let cost;
    try{({cost}=await verifyReceipt(hash,receipt));}
    catch(e){session.locked=e.message+' for '+hash;journal({event:'unknown',id,kind,hash,reason:e.message});throw Object.assign(Error(e.message+'; session locked'),{ambiguous:true});}
    if(cost>maxCost){session.locked='fee above the signed bound for '+hash;journal({event:'fee-anomaly',id,kind,hash,costWei:String(cost),maxCostWei:String(maxCost)});}
    session.gasWei+=cost-maxCost;
    await fault('after-receipt');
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
    session.spent+=micro; // reserved; released only when the payment is definitely not made
    let r;
    try{r=await send('payment',id,data,st,{simulateDecision:true,extra:{amount:String(micro),recipient:s.agentRecipient}});}
    catch(e){if(!e.ambiguous&&!session.locked)session.spent-=micro;throw e;}
    const result=paymentResult(r.hash,r.receipt,micro,s.agentRecipient,r.cost);
    if(!result){session.locked='unexpected receipt for '+r.hash;journal({event:'failed',id,kind:'payment',hash:r.hash,reason:'receipt does not match'});throw Error('Receipt does not match the request; session locked');}
    if(!result.paid)session.spent-=micro;
    session.payments++;
    journal({event:'confirmed',id,kind:'payment',hash:r.hash,paid:result.paid,amount:String(micro),gasCostWei:String(r.cost),result});
    return result;
  }

  async function accept({id}){
    guard();
    const st=await freshState();
    if(st.s.accepted)return {alreadyAccepted:true,terms};
    if(st.s.revoked)throw Error('Agreement revoked');
    const r=await send('accept',id,ACCEPT_SELECTOR+terms.slice(2),st,{simulateDecision:false});
    if(r.receipt.status!=='0x1'){journal({event:'failed',id,kind:'accept',hash:r.hash});throw Error('Acceptance reverted');}
    const result={accepted:true,transaction:r.hash,terms};
    journal({event:'confirmed',id,kind:'accept',hash:r.hash,gasCostWei:String(r.cost),result});
    return result;
  }

  // Revocation only reduces authority. Operator-only: not reachable with the agent token or over MCP.
  async function revoke({id}){
    guard();
    const st=await freshState();
    if(st.s.revoked)return {alreadyRevoked:true};
    const r=await send('revoke',id,REVOKE_SELECTOR,st,{simulateDecision:false});
    if(r.receipt.status!=='0x1'){journal({event:'failed',id,kind:'revoke',hash:r.hash});throw Error('Revocation reverted');}
    const result={revoked:true,transaction:r.hash};
    journal({event:'confirmed',id,kind:'revoke',hash:r.hash,gasCostWei:String(r.cost),result});
    return result;
  }

  // x402 purchase limited to the operator's configured resource and the agreement's payout.
  // Durable: the offer, the payment and the delivery are journaled under the idempotency key, so a
  // retry or resume after any interruption redeems the existing payment and never pays twice.
  async function purchase({id},{resumeOnly=false}={}){
    guard();
    const x=opts.x402;if(!x?.resource)throw Error('No x402 resource was allowed when this session started');
    const ev=events();
    const started=ev.findLast(e=>e.id===id&&e.event==='x402-offer');
    let offer;
    if(started){
      offer={resource:started.offer.resource,accepted:started.offer.accepted,amount:BigInt(started.offer.amount)};
      if(offer.resource.url!==x.resource||lower(offer.accepted.payTo)!==lower(initial.agentRecipient)||lower(started.account)!==lower(account)||lower(started.actor)!==lower(initial.agent))
        throw Error('The journaled offer does not match this session');
    }else{
      if(resumeOnly)throw Error('No purchase was started with this key; nothing to resume');
      const s=(await freshState()).s;
      offer=await discoverOffer({resource:x.resource,allowedResources:[x.resource],recipient:s.agentRecipient,maxAmount:x.maxAmount??'0.01',fetcher});
      if(offer.amount>limits.maxPayment)throw Error('Seller price exceeds the session limit');
      journal({event:'x402-offer',id,kind:'x402',resource:x.resource,price:String(offer.amount),recipient:offer.accepted.payTo,account,actor:signer.address,
        challenge:offer.accepted.extra.challenge,offer:{resource:offer.resource,accepted:offer.accepted,amount:String(offer.amount)}});
    }
    let payment=ev.findLast(e=>e.id===id+':pay'&&e.event==='confirmed')?.result;
    const recovered=!!payment;
    if(!payment){
      if(resumeOnly)throw Error('This purchase has no confirmed payment. Nothing was paid; buy again with the same key to pay once.');
      const decimal=(offer.amount/1000000n)+'.'+String(offer.amount%1000000n).padStart(6,'0');
      payment=await pay({amount:decimal,id:id+':pay'});
    }
    if(!payment.paid)throw Error('The agreement refused the purchase payment; nothing was paid');
    // Seller requires finality; wait for confirmations before redeeming.
    const want=BigInt(payment.block)+BigInt(x.confirmations??12);
    for(let i=0;i<300&&BigInt(await rpc('eth_blockNumber'))<want;i++)await new Promise(r=>setTimeout(r,2000));
    await fault('before-attribution');
    const expected=attributionMessage({account,url:offer.resource.url,recipient:offer.accepted.payTo,amount:offer.accepted.amount,
      challenge:offer.accepted.extra.challenge,transaction:payment.transaction});
    const signAttribution=async message=>{
      if(message!==expected)throw Error('Attribution message differs from the reviewed purchase');
      const signature=await signer.signMessage({message});
      await fault('before-redemption');
      return signature;
    };
    let response;
    for(let attempt=0;attempt<20;attempt++){
      try{response=await redeemPurchase({offer,transaction:payment.transaction,allowedResources:[x.resource],account,signAttribution,fetcher});break;}
      catch(e){if(e.fault||attempt===19)throw Error('Paid but not yet redeemed: '+e.message+'. Resume with the same key; never pay again.');await new Promise(r=>setTimeout(r,6000));}
    }
    const body=await response.text();
    await fault('after-delivery');
    if(!ev.some(e=>e.id===id&&e.event==='confirmed'))
      journal({event:'confirmed',id,kind:'x402',hash:payment.transaction,resource:x.resource,contentSha256:sha256(body)});
    return {purchased:true,resource:x.resource,payment,content:body.slice(0,2000),...(recovered?{recovered:true}:{})};
  }
  function fetcher(url,init={}){
    const x=opts.x402;
    // x.fetcher exists only for fork tests that route the configured resource to a local seller.
    if(x.fetcher)return x.fetcher(url,init);
    return fetch(url,{...init,headers:{...(init.headers??{}),...(x.buyerToken?{Authorization:'Bearer '+x.buyerToken}:{})}});
  }

  /**
   * Verified reconciliation of every unresolved broadcast from the journal. A mined transaction is
   * checked (canonical block, sender, target, decision) and completed; one that was never included and
   * whose nonce is still unused is closed; anything else keeps the session locked.
   */
  async function reconcile(){
    const notes=[];
    for(const e of unresolvedEntries(events())){
      if(!e.hash){session.locked=`Unresolved ${e.kind} ${e.id} has no hash`;notes.push(session.locked);continue;}
      let receipt=await rpc('eth_getTransactionReceipt',[e.hash]).catch(()=>null);
      // A transaction the node still holds is given up to a minute to be included.
      for(let i=0;i<30&&!receipt&&await rpc('eth_getTransactionByHash',[e.hash]).catch(()=>null);i++){
        await new Promise(r=>setTimeout(r,2000));receipt=await rpc('eth_getTransactionReceipt',[e.hash]).catch(()=>null);}
      if(receipt){
        let cost;try{({cost}=await verifyReceipt(e.hash,receipt));}catch(err){session.locked=err.message+' for '+e.hash;notes.push(session.locked);continue;}
        if(e.kind==='payment'){
          const result=paymentResult(e.hash,receipt,BigInt(e.amount),e.recipient,cost);
          if(!result){session.locked='unexpected receipt for '+e.hash;notes.push(session.locked);continue;}
          journal({event:'reconciled',id:e.id,hash:e.hash,mined:true,status:receipt.status});
          journal({event:'confirmed',id:e.id,kind:'payment',hash:e.hash,paid:result.paid,amount:e.amount,gasCostWei:String(cost),result,reconciled:true});
        }else{
          journal({event:'reconciled',id:e.id,hash:e.hash,mined:true,status:receipt.status});
          if(receipt.status==='0x1')journal({event:'confirmed',id:e.id,kind:e.kind,hash:e.hash,gasCostWei:String(cost),reconciled:true,
            result:e.kind==='accept'?{accepted:true,transaction:e.hash,terms}:{revoked:true,transaction:e.hash}});
        }
        notes.push(`${e.id}: mined in a canonical block`);continue;
      }
      if(await rpc('eth_getTransactionByHash',[e.hash]).catch(()=>null)){session.locked='still pending: '+e.hash;notes.push(session.locked);continue;}
      const latest=BigInt(await rpc('eth_getTransactionCount',[initial.agent,'latest']));
      const pending=BigInt(await rpc('eth_getTransactionCount',[initial.agent,'pending']));
      if(latest===BigInt(e.nonce)&&pending===latest){
        // Never included and its nonce is unused: any later transaction takes this nonce, so the
        // abandoned signature can never also be mined.
        journal({event:'reconciled',id:e.id,hash:e.hash,mined:false,reason:'not found; nonce '+e.nonce+' unused'});
        notes.push(`${e.id}: never included`);continue;
      }
      session.locked=`nonce ${e.nonce} was used by another transaction and ${e.hash} is not found; check the explorer, then run nweta-signer resolve`;
      notes.push(session.locked);
    }
    if(!notes.some(n=>n===session.locked))session.locked=null;
    return {locked:session.locked,notes};
  }

  function lifetime(){
    let spent=0n,gas=0n;
    for(const e of events())if(e.event==='confirmed'){if(e.kind==='payment'&&e.paid)spent+=BigInt(e.amount);if(e.gasCostWei)gas+=BigInt(e.gasCostWei);}
    return {spentMicroUsdc:String(spent),gasWei:String(gas)};
  }
  function status(){
    return {agent:signer?.address??null,account,terms,chainId:196,active:!stopped&&!!signer&&Date.now()<=expires,locked:session.locked,busy:session.busy,
      expiresAt:new Date(expires).toISOString(),spentMicroUsdc:String(session.spent),limitMicroUsdc:String(limits.maxTotal),
      maxPaymentMicroUsdc:String(limits.maxPayment),gasSpentWei:String(session.gasWei),gasLimitWei:String(limits.maxGasWei),
      payments:session.payments,x402Resource:opts.x402?.resource??null,lifetime:lifetime()};
  }

  // One request at a time. A key that completed (in this or an earlier session) returns its journaled
  // result; an x402 key resumes its own purchase. A key is bound to one kind of operation.
  async function serial(id,kind,fn){
    if(!/^[A-Za-z0-9:_-]{8,80}$/.test(id??''))throw Error('An idempotency key (8-80 characters) is required');
    if(session.results.has(id))return session.results.get(id);
    if(session.busy)throw Error('Another signing request is in progress');
    session.busy=true;
    try{
      const ev=events();
      const other=ev.find(e=>e.id===id&&e.kind&&e.kind!==kind);
      if(other)throw Error('This idempotency key was used for a '+other.kind+' request');
      const done=ev.findLast(e=>e.id===id&&e.event==='confirmed');
      if(done&&kind!=='x402'&&done.result){const r={...done.result,recovered:true};session.results.set(id,r);return r;}
      const r=await fn();session.results.set(id,r);return r;
    }finally{session.busy=false;if(stopped)signer=undefined;}
  }

  const server=createServer(async(req,res)=>{
    const reply=(code,body)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body));};
    try{
      const given=Buffer.from((req.headers.authorization??'').replace(/^Bearer /,''));
      const is=t=>{const want=Buffer.from(t);return given.length===want.length&&timingSafeEqual(given,want);};
      const role=is(operatorToken)?'operator':is(agentToken)?'agent':null;
      if(req.headers.host?.split(':')[0]!=='127.0.0.1'||!role)return reply(401,{error:'Unauthorized'});
      if(req.headers.origin)return reply(403,{error:'Browser requests are refused'});
      let body='';for await(const c of req){body+=c;if(body.length>4096)return reply(413,{error:'Too large'});}
      const input=body?JSON.parse(body):{};
      const allowed=new Set(['id','amount']);
      for(const k of Object.keys(input))if(!allowed.has(k))return reply(400,{error:'Unexpected field '+k+'; recipient, task, account and gas are fixed by the session'});
      const operatorOnly=['/stop','/revoke','/reconcile'];
      if(operatorOnly.includes(req.url)&&role!=='operator')return reply(403,{error:'Operator-only operation'});
      if(req.method==='GET'&&req.url==='/status')return reply(200,status());
      if(req.method==='POST'&&req.url==='/stop'){reply(200,{stopped:true,finishing:session.busy});return stop('requested');}
      if(req.method==='POST'&&req.url==='/reconcile'){if(session.busy)return reply(409,{error:'A request is in progress'});return reply(200,await reconcile());}
      if(req.method==='POST'&&req.url==='/pay')return reply(200,await serial(input.id,'payment',()=>pay(input)));
      if(req.method==='POST'&&req.url==='/accept')return reply(200,await serial(input.id,'accept',()=>accept(input)));
      if(req.method==='POST'&&req.url==='/revoke')return reply(200,await serial(input.id,'revoke',()=>revoke(input)));
      if(req.method==='POST'&&req.url==='/x402')return reply(200,await serial(input.id,'x402',()=>purchase(input)));
      if(req.method==='POST'&&req.url==='/x402/resume')return reply(200,await serial(input.id,'x402',()=>purchase(input,{resumeOnly:true})));
      reply(404,{error:'Unknown operation'});
    }catch(e){reply(400,{error:e.message});}
  });
  // Claim the session file before listening so two sessions can never share the state directory.
  const file=sessionPath(dir),opFile=operatorPath(dir);
  await claimFile(file,'');
  try{await claimFile(opFile,'');}catch(e){rmSync(file,{force:true});throw e;}
  await new Promise(r=>server.listen(opts.port??0,'127.0.0.1',r));
  const port=server.address().port;
  writeFileSync(file,JSON.stringify({port,token:agentToken,pid:process.pid,account,agent:signer.address,expires}),{flag:'r+'});
  writeFileSync(opFile,JSON.stringify({port,token:operatorToken,pid:process.pid,account,expires}),{flag:'r+'});
  const timer=setInterval(()=>{if(Date.now()>expires||!existsSync(file))stop(Date.now()>expires?'expired':'session file removed');},1000);
  journal({event:'session',agent:signer.address,account,expires:new Date(expires).toISOString(),limits:{maxTotal:String(limits.maxTotal),maxPayment:String(limits.maxPayment),maxGasWei:String(limits.maxGasWei),maxFeePerGas:String(limits.maxFeePerGas)}});
  // A previous session's unresolved broadcast is reconciled from chain state before any new request.
  const startup=await reconcile().catch(e=>{session.locked='reconciliation failed: '+e.message;return {locked:session.locked,notes:[]};});

  // Stopping refuses new requests at once; a request already signing finishes its broadcast,
  // receipt and journal entry before the key is dropped.
  function stop(reason){
    if(stopped)return;stopped=true;clearInterval(timer);
    if(!session.busy)signer=undefined;
    for(const f of [file,opFile])try{rmSync(f,{force:true});}catch{}
    server.close();journal({event:'stopped',reason,finishing:session.busy});
  }
  return {status,stop,port,sessionFile:file,operatorFile:opFile,journalFile,startup,reconcile,
    // Test-only: abandon the session as if the process had died (no journal entry, files left behind).
    _crash(){stopped=true;signer=undefined;clearInterval(timer);server.closeAllConnections?.();server.close();},
    _internal:{pay,accept,purchase,revoke}};
}

/** Record an operator resolution of an ambiguous broadcast after checking the chain. */
export async function resolveJournal({account,hash,rpcUrl='https://rpc.xlayer.tech',dir=stateDir(),reason}){
  if(!/^0x[0-9a-fA-F]{64}$/.test(hash??''))throw Error('Transaction hash required');
  if((reason??'').length<10)throw Error('Say what you checked (at least 10 characters)');
  if(existsSync(sessionPath(dir))&&await sessionLive(sessionPath(dir)))throw Error('Stop the running session first; it reconciles on start');
  const receipt=await rpcCall(rpcUrl,'eth_getTransactionReceipt',[hash]);
  const seen=await rpcCall(rpcUrl,'eth_getTransactionByHash',[hash]);
  if(seen&&!receipt)throw Error('The transaction is pending; wait for it instead of resolving');
  const file=journalPath(account,dir);
  const open=unresolvedEntries(readJournal(file).events).filter(e=>e.hash===hash);
  if(!open.length)throw Error('No unresolved entry for this hash');
  appendJournal(file,{event:'resolved',id:open.at(-1).id,hash,mined:!!receipt,status:receipt?.status??null,reason});
  return {resolved:hash,mined:!!receipt,status:receipt?.status??null};
}
