// x402 v2 HTTP transport with a Nweta-specific settlement scheme.
import {amountUnits} from './sdk.mjs';

export const scheme='nweta-receipt';
export const network='eip155:196';
export const asset='0xb6ceceab302e2e4948951ee7843fc24e92933061';
const address=/^0x[0-9a-f]{40}$/i;
const hash=/^0x[0-9a-f]{64}$/i;
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase();
const encode=value=>btoa(Array.from(new TextEncoder().encode(JSON.stringify(value)),byte=>String.fromCharCode(byte)).join(''));
function decode(value){
  if(typeof value!=='string'||value.length>4096||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('Invalid payment header');
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(value),character=>character.charCodeAt(0))));
}
function validateResource(resource){
  const url=new URL(resource);
  if(url.protocol!=='https:'||url.username||url.password||url.hash||url.port)
    throw Error('Use a configured HTTPS seller resource');
  return url.href;
}
function boundedAmount(amount){
  if(typeof amount!=='string'||!/^[1-9][0-9]{0,9}$/.test(amount)||BigInt(amount)>0xffffffffn)
    throw Error('Invalid exact micro-USDC price');
  return BigInt(amount);
}
function decimal(units){
  return (units/1000000n)+'.'+String(units%1000000n).padStart(6,'0');
}

export async function discoverOffer({resource,allowedResources,recipient,maxAmount,fetcher=fetch}){
  const url=validateResource(resource);
  if(!allowedResources.includes(url)||!address.test(recipient))throw Error('Seller is outside the configured scope');
  const response=await fetcher(url,{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(response.status!==402)throw Error('Expected a payment requirement');
  const offer=decode(response.headers.get('PAYMENT-REQUIRED'));
  if(offer.x402Version!==2||offer.resource?.url!==url||!Array.isArray(offer.accepts))throw Error('Unexpected payment requirement');
  const accepted=offer.accepts.find(item=>item?.scheme===scheme&&item.network===network&&same(item.asset,asset)&&same(item.payTo,recipient));
  if(!accepted||!hash.test(accepted.extra?.challenge)||accepted.maxTimeoutSeconds!==300)throw Error('No scoped Nweta payment requirement');
  const amount=boundedAmount(accepted.amount);
  if(amount>BigInt(amountUnits(maxAmount)))throw Error('Seller price exceeds the configured maximum');
  return {resource:offer.resource,accepted,amount};
}

// Run only after the seller and amount have been explicitly configured. An
// unresolved transaction must be retried with its existing hash, never repaid.
export async function preparePurchase(sdk, scope, offer){
  if(offer.accepted.scheme!==scheme||offer.accepted.network!==network||!same(offer.accepted.asset,asset)||
     !same(offer.accepted.payTo,scope.recipient)||!scope.allowedResources.includes(validateResource(offer.resource.url))||
     boundedAmount(offer.accepted.amount)!==offer.amount||offer.amount>BigInt(amountUnits(scope.maxAmount)))
    throw Error('Purchase falls outside the authorized scope');
  const prepared=await sdk.prepare({account:scope.account,actor:scope.actor,task:scope.task,
    recipient:scope.recipient,amount:decimal(offer.amount),validFor:240});
  if(!prepared.paidIfExecuted)throw Error('Nweta policy denies this purchase');
  return prepared;
}

export function attributionMessage({account,url,recipient,amount,challenge,transaction}){
  return JSON.stringify(['Nweta x402 receipt attribution v1',network,asset,
    account.toLowerCase(),validateResource(url),recipient.toLowerCase(),amount,challenge.toLowerCase(),transaction.toLowerCase()]);
}

export async function redeemPurchase({offer,transaction,allowedResources,account,signAttribution,fetcher=fetch}){
  if(!hash.test(transaction))throw Error('Expected a confirmed payment transaction hash');
  const url=validateResource(offer.resource.url);
  if(!allowedResources.includes(url))throw Error('Seller is outside the configured scope');
  let attribution;
  if(offer.accepted.extra?.attribution==='eip191'){
    if(!address.test(account)||typeof signAttribution!=='function')throw Error('A scoped buyer wallet must attribute this receipt');
    attribution=await signAttribution(attributionMessage({account,url,recipient:offer.accepted.payTo,
      amount:offer.accepted.amount,challenge:offer.accepted.extra.challenge,transaction}));
  }
  const proof=encode({x402Version:2,resource:offer.resource,accepted:offer.accepted,payload:{transaction,attribution}});
  const response=await fetcher(url,{method:'GET',redirect:'error',credentials:'omit',
    cache:'no-store',headers:{'PAYMENT-SIGNATURE':proof},signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('Seller rejected payment proof');
  const receipt=decode(response.headers.get('PAYMENT-RESPONSE'));
  if(receipt.success!==true||receipt.network!==network||!same(receipt.transaction,transaction))throw Error('Seller returned an incompatible receipt');
  return response;
}

// Seller must provide an atomic store shared by all instances. Its bind()
// operation uniquely binds both a purchase ID and a transaction hash, and
// accepts retries only for the same pair. Serve an idempotent GET resource.
export function receiptSeller({resource,recipient,account,actor,price,store,pin,verify,serve,authorize,verifyAttribution,claimGraceMs=0}){
  const url=validateResource(resource);
  const amount=String(amountUnits(price));
  if(![recipient,account,actor].every(value=>address.test(value)))throw Error('Invalid seller configuration');
  if(typeof authorize!=='function')throw Error('Seller must authenticate the scoped buyer');
  return async request=>{
    if(request.method!=='GET'||request.url!==url)return new Response(null,{status:404});
    const headers={'Cache-Control':'no-store'};
    if(!await authorize(request,{account,actor}))return new Response(null,{status:401,headers});
    const proofHeader=request.headers.get('PAYMENT-SIGNATURE');
    if(!proofHeader){
      const challenge='0x'+Array.from(crypto.getRandomValues(new Uint8Array(32)),byte=>byte.toString(16).padStart(2,'0')).join('');
      const block=await pin();
      const expires=Date.now()+300000;
      await store.issue(challenge,{expires,claimUntil:expires+claimGraceMs,block,url,amount,account,actor,recipient});
      const accepted={scheme,network,asset,amount,payTo:recipient,maxTimeoutSeconds:300,
        extra:{challenge,...(verifyAttribution?{attribution:'eip191'}:{})}};
      return new Response(null,{status:402,headers:{...headers,'PAYMENT-REQUIRED':encode({x402Version:2,resource:{url},accepts:[accepted]})}});
    }
    let proof;
    try { proof=decode(proofHeader); } catch { return new Response(null,{status:400,headers}); }
    const accepted=proof?.accepted;
    const transaction=proof?.payload?.transaction;
    const challenge=accepted?.extra?.challenge;
    if(proof?.x402Version!==2||proof.resource?.url!==url||accepted?.scheme!==scheme||accepted.network!==network||
       !same(accepted.asset,asset)||accepted.amount!==amount||!same(accepted.payTo,recipient)||
       !hash.test(challenge)||!hash.test(transaction))return new Response(null,{status:400,headers});
    const purchase=await store.get(challenge);
    if(!purchase||purchase.url!==url||purchase.amount!==amount||!same(purchase.account,account)||
       !same(purchase.actor,actor)||!same(purchase.recipient,recipient)||
       (purchase.transaction ? !same(purchase.transaction,transaction) : (purchase.claimUntil??purchase.expires)<=Date.now()))
      return new Response(null,{status:402,headers});
    const tx=transaction.toLowerCase();
    let verified;
    try {
      if(verifyAttribution){
        const signature=proof.payload.attribution;
        if(typeof signature!=='string'||!/^0x[0-9a-f]{130}$/i.test(signature)||
           !await verifyAttribution({actor,message:attributionMessage({...purchase,challenge,transaction:tx}),signature}))
          return new Response(null,{status:403,headers});
      }
      verified=await verify({...purchase,transaction:tx});
    }
    catch { return new Response(null,{status:402,headers}); }
    if(!verified||!await store.bind(challenge,tx))
      return new Response(null,{status:402,headers});
    return new Response(await serve(),{headers:{...headers,'Content-Type':'application/json',
      'PAYMENT-RESPONSE':encode({success:true,network,transaction:tx,payer:account})}});
  };
}

export function verifiedPurchase(rpc,{confirmations,requireFinalized=false}){
  if(!Number.isSafeInteger(confirmations)||confirmations<1)throw Error('Choose a confirmation policy');
  const transfer='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
  const indexed=topic=>'0x'+topic.slice(-40);
  return async ({transaction,block,amount,account,actor,recipient,expires})=>{
    const evidence=await rpc.replayDecision(transaction,account);
    if(!evidence.paid||!evidence.allMatch||evidence.circuits.length!==4||!same(evidence.actor,actor)||
       !same(evidence.recipient,recipient)||evidence.amountBaseUnits!==amount||BigInt(evidence.block)<=BigInt(block)||
       BigInt(await rpc.pin())-BigInt(evidence.block)+1n<BigInt(confirmations))return false;
    const receipt=await rpc.rpc('eth_getTransactionReceipt',[transaction]);
    if(receipt?.blockHash!==evidence.blockHash||BigInt(receipt.status)!==1n)return false;
    if(requireFinalized){
      const finalized=await rpc.rpc('eth_getBlockByNumber',['finalized',false]);
      if(!finalized?.number||BigInt(finalized.number)<BigInt(evidence.block))return false;
    }
    const included=await rpc.rpc('eth_getBlockByNumber',[evidence.block,false]);
    if(included?.hash!==evidence.blockHash||
       (requireFinalized&&(!included.timestamp||BigInt(included.timestamp)*1000n>BigInt(expires))))return false;
    const debits=receipt.logs.filter(log=>same(log.address,asset)&&log.topics.length===3&&
      log.topics[0]===transfer&&same(indexed(log.topics[1]),account));
    return debits.length===1&&same(indexed(debits[0].topics[2]),recipient)&&BigInt(debits[0].data)===BigInt(amount);
  };
}
