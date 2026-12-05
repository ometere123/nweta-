import assert from 'node:assert/strict';
import test from 'node:test';
import {discoverOffer, preparePurchase, receiptSeller, redeemPurchase} from './x402.mjs';

const resource='https://seller.example/report';
const recipient='0x'+'11'.repeat(20),account='0x'+'22'.repeat(20),actor='0x'+'33'.repeat(20);
const transaction='0x'+'aa'.repeat(32);
const scope={allowedResources:[resource],maxAmount:'0.20',recipient,account,actor,task:'0x'+'bb'.repeat(32)};

test('a scoped seller redeem is idempotent and one payment cannot buy twice',async ()=>{
  const quotes=new Map(),uses=new Map(),bindings=new Map();
  const store={
    issue:(key,value)=>quotes.set(key,value),
    get:key=>quotes.get(key),
    bind(key,tx){
      if(uses.has(tx)&&uses.get(tx)!==key||bindings.has(key)&&bindings.get(key)!==tx)return false;
      uses.set(tx,key);
      bindings.set(key,tx);
      return true;
    },
  };
  const seller=receiptSeller({resource,recipient,account,actor,price:'0.20',store,pin:()=> '0x2',
    authorize:request=>request.headers.get('Authorization')==='Bearer test-only',
    verify:purchase=>purchase.transaction===transaction&&purchase.amount==='200000',
    serve:()=>JSON.stringify({report:'paid resource'}),
  });
  const fetcher=(url,options)=>{
    const headers=new Headers(options.headers);
    headers.set('Authorization','Bearer test-only');
    assert.equal(options.redirect,'error');
    return seller(new Request(url,{...options,headers}));
  };
  assert.equal((await seller(new Request(resource))).status,401);
  await assert.rejects(discoverOffer({resource,...scope,recipient:actor,fetcher}),/No scoped/);
  await assert.rejects(discoverOffer({resource,...scope,maxAmount:'0.19',fetcher}),/price exceeds/);
  await assert.rejects(discoverOffer({...scope,resource:'https://seller.example/private',fetcher}),/outside/);
  const offer=await discoverOffer({resource,...scope,fetcher});
  await assert.rejects(preparePurchase({prepare:async()=>({paidIfExecuted:false})},scope,offer),/policy denies/);
  const prepared=await preparePurchase({prepare:async args=>({...args,paidIfExecuted:true})},scope,offer);
  assert.equal(prepared.amount,'0.200000');
  const redeem=offer=>redeemPurchase({offer,transaction,allowedResources:scope.allowedResources,fetcher});
  assert.deepEqual(await (await redeem(offer)).json(),{report:'paid resource'});
  assert.equal((await redeem(offer)).status,200);
  const another=await discoverOffer({resource,...scope,fetcher});
  await assert.rejects(redeem(another),/rejected/);
});
