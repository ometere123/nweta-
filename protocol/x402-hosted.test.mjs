import assert from 'node:assert/strict';
import test from 'node:test';
import {createHostedSeller} from './x402-hosted.mjs';
import {asset,discoverOffer,redeemPurchase} from './x402.mjs';

test('Worker-compatible seller authenticates buyers and requires finality before granting access',async ()=>{
  const address=byte=>'0x'+byte.repeat(20);
  const hash=byte=>'0x'+byte.repeat(32);
  const resource='https://seller.example/v1/x402/report';
  const account=address('11'),actor=address('22'),recipient=address('33'),token='ab'.repeat(32),transaction=hash('44');
  const blockHash=hash('55');
  const indexed=address=>'0x'+address.slice(2).padStart(64,'0');
  let block='0x10',finalized='0x10',debited=200000,transactionHash=null;
  const paidAt=Math.floor(Date.now()/1000);
  let timestamp=paidAt;
  const rpc={
    pin:async()=>block,
    replayDecision:async tx=>{
      assert.equal(tx,transaction);
      return {paid:true,allMatch:true,circuits:[1,2,3,4],actor,recipient,amountBaseUnits:'200000',block:'0x11',blockHash};
    },
    async rpc(method,params){
      if(method==='eth_getBlockByNumber')return {number:params[0]==='finalized'?finalized:params[0],hash:blockHash,timestamp:'0x'+timestamp.toString(16)};
      assert.equal(method,'eth_getTransactionReceipt');
      return {blockHash,status:'0x1',logs:[{address:asset,data:'0x'+debited.toString(16),
        topics:['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',indexed(account),indexed(recipient)]}]};
    },
  };
  const purchases=new Map();
  const db=async (url,options)=>{
    assert.equal(url.origin,'https://project.supabase.example');
    const body=options.body&&JSON.parse(options.body);
    if(url.pathname.endsWith('/rpc/bind_x402_purchase')){
      const purchase=purchases.get(body.p_challenge);
      const allowed=purchase&&(purchase.transaction_hash===body.p_transaction||!transactionHash);
      if(allowed){transactionHash=body.p_transaction;purchase.transaction_hash=transactionHash;}
      return Response.json(Boolean(allowed));
    }
    if(body){purchases.set(body.challenge,body);return new Response(null,{status:201});}
    return Response.json([purchases.get(url.searchParams.get('challenge').slice(3))].filter(Boolean));
  };
  const signed=new Map();
  const signature='0x'+'aa'.repeat(65);
  const seller=createHostedSeller({SUPABASE_URL:'https://project.supabase.example',SUPABASE_SERVICE_ROLE_KEY:'fixture',
    X402_RESOURCE_URL:resource,X402_BUYER_TOKEN:token,X402_ACCOUNT:account,X402_ACTOR:actor,X402_RECIPIENT:recipient,
    X402_PRICE:'0.20',X402_CONFIRMATIONS:'2'},{fetcher:db,rpc,
    verifyAttribution:async proof=>proof.actor===actor&&signed.get(proof.signature)===proof.message});
  assert.equal((await seller(new Request(resource))).status,401);
  assert.equal((await seller(new Request(resource+'?other=resource'))).status,404);
  const fetcher=(url,init)=>{
    const headers=new Headers(init.headers);
    headers.set('Authorization','Bearer '+token);
    return seller(new Request(url,{...init,headers}));
  };
  const settings={resource,allowedResources:[resource],recipient,fetcher,maxAmount:'0.20'};
  const offer=await discoverOffer(settings);
  const redeem=(extra={})=>redeemPurchase({...settings,offer,transaction,account,
    signAttribution:async message=>{signed.set(signature,message);return signature;},...extra});
  await assert.rejects(redeem({signAttribution:undefined}),/attribute/);
  await assert.rejects(redeem({signAttribution:async()=>signature}),/rejected/);
  block='0x12';
  await assert.rejects(redeem(),/rejected/);
  finalized='0x11';
  debited--;
  await assert.rejects(redeem(),/rejected/);
  debited++;
  const purchase=purchases.get(offer.accepted.extra.challenge);
  purchase.pay_until=new Date(paidAt*1000).toISOString();
  timestamp++;
  await assert.rejects(redeem(),/rejected/);
  timestamp--;
  const responses=await Promise.all([redeem(),redeem()]);
  assert.ok(responses.every(response=>response.status===200));
});
