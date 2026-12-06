#!/usr/bin/env node
// Hosted x402 lifecycle against the REAL Supabase purchase store (x402_purchases and
// bind_x402_purchase), with a deterministic chain stub in place of X Layer. Nothing is paid,
// signed on-chain or broadcast: the chain answers are fixtures, labelled as such in the output.
// Credentials come from backend/.dev.vars and are never printed. The challenges it creates are
// listed at the end so they can be removed by the operator (service_role cannot delete them).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHostedSeller} from './x402-hosted.mjs';
import {asset,discoverOffer,redeemPurchase} from './x402.mjs';

const vars=Object.fromEntries(readFileSync(new URL('../backend/.dev.vars',import.meta.url),'utf8').split(/\r?\n/)
  .map(l=>l.match(/^(SUPABASE_URL|SUPABASE_SERVICE_ROLE_KEY)=("?)(.*)\2$/)).filter(Boolean).map(m=>[m[1],m[3]]));
if(!vars.SUPABASE_URL||!vars.SUPABASE_SERVICE_ROLE_KEY)throw Error('Supabase is not configured in backend/.dev.vars');

const address=b=>'0x'+b.repeat(20),hash=b=>'0x'+b.repeat(32),indexed=a=>'0x'+a.slice(2).padStart(64,'0');
const resource='https://nweta-api.delealufejoel.workers.dev/v1/x402/report';
const account=address('11'),actor=address('22'),recipient=address('33'),token='ab'.repeat(32);
const transaction='0x'+[...crypto.getRandomValues(new Uint8Array(32))].map(b=>b.toString(16).padStart(2,'0')).join('');
const blockHash=hash('55');
let block='0x10',finalized='0x10',debited=200000,timestamp=Math.floor(Date.now()/1000);
const rpc={ // deterministic chain fixture (not X Layer)
  pin:async()=>block,
  replayDecision:async t=>({paid:t===transaction,allMatch:true,circuits:[1,2,3,4],actor,recipient,amountBaseUnits:'200000',block:'0x11',blockHash}),
  async rpc(method,params){
    if(method==='eth_getBlockByNumber')return {number:params[0]==='finalized'?finalized:params[0],hash:blockHash,timestamp:'0x'+timestamp.toString(16)};
    return {blockHash,status:'0x1',logs:[{address:asset,data:'0x'+debited.toString(16),topics:['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',indexed(account),indexed(recipient)]}]};
  },
};
const signed=new Map(),signature='0x'+'aa'.repeat(65);
const seller=createHostedSeller({...vars,X402_RESOURCE_URL:resource,X402_BUYER_TOKEN:token,X402_ACCOUNT:account,X402_ACTOR:actor,
  X402_RECIPIENT:recipient,X402_PRICE:'0.20',X402_CONFIRMATIONS:'2'},{rpc,
  verifyAttribution:async p=>p.actor===actor&&signed.get(p.signature)===p.message});
const fetcher=(url,init={})=>{const h=new Headers(init.headers);h.set('Authorization','Bearer '+token);return seller(new Request(url,{...init,headers:h}))};
const settings={resource,allowedResources:[resource],recipient,fetcher,maxAmount:'0.20'};
const challenges=[];const results=[];
const step=async(name,fn)=>{try{await fn();results.push([name,true]);console.log('PASS',name)}catch(e){results.push([name,false]);console.log('FAIL',name,'-',e.message)}};

await step('unauthenticated request is refused (401)',async()=>assert.equal((await seller(new Request(resource))).status,401));
await step('other resource is refused (404)',async()=>assert.equal((await seller(new Request(resource+'?x=1'))).status,404));
let offer;
await step('real HTTP 402 with price discovery, quote stored in Supabase',async()=>{
  const raw=await fetcher(resource);assert.equal(raw.status,402);
  offer=await discoverOffer(settings);challenges.push(offer.accepted.extra.challenge);
  assert.equal(offer.amount,200000n);assert.equal(offer.accepted.payTo.toLowerCase(),recipient);
});
await step('excessive price is refused by the buyer',async()=>assert.rejects(discoverOffer({...settings,maxAmount:'0.10'}),/exceeds/));
await step('seller outside the scope is refused',async()=>assert.rejects(discoverOffer({...settings,allowedResources:['https://other.example/v1/x402/report']}),/scope/));
const redeem=(extra={})=>redeemPurchase({...settings,offer,transaction,account,signAttribution:async m=>{signed.set(signature,m);return signature},...extra});
await step('missing EIP-191 attribution is refused',async()=>assert.rejects(redeem({signAttribution:undefined}),/attribute/));
await step('forged attribution is refused',async()=>assert.rejects(redeem({signAttribution:async()=>signature}),/rejected/));
block='0x12';
await step('payment not yet finalized is refused',async()=>assert.rejects(redeem(),/rejected/));
finalized='0x11';debited--;
await step('underpayment is refused',async()=>assert.rejects(redeem(),/rejected/));
debited++;
await step('concurrent redemptions of one payment both deliver (idempotent)',async()=>{
  const r=await Promise.all([redeem(),redeem()]);assert.ok(r.every(x=>x.status===200));
});
await step('a repeat redemption still delivers the same purchase',async()=>assert.equal((await redeem()).status,200));
await step('the same payment cannot redeem a second challenge',async()=>{
  const second=await discoverOffer(settings);challenges.push(second.accepted.extra.challenge);
  await assert.rejects(redeemPurchase({...settings,offer:second,transaction,account,signAttribution:async m=>{signed.set(signature,m);return signature}}),/rejected/);
});
console.log(JSON.stringify({evidence:'production Supabase storage + deterministic chain fixture; no payment, no broadcast',passed:results.filter(r=>r[1]).length,total:results.length,challenges}));
process.exit(results.every(r=>r[1])?0:1);
