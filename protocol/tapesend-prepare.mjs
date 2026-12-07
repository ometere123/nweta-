// Automatic notification PREPARATION (read-only). Not delivery: nothing here signs or sends.
// Discovers confirmed agreement events from the Proof indexer, authenticates each against chain receipts on two independent
// providers, generates the public notices with the shared encoder, and derives every notice's delivery status from the hub inbox
// (a digest already delivered from circuit 43's container is "delivered"). Status lives on chain, so an interrupted run loses nothing.
//   node protocol/tapesend-prepare.mjs [--out docs/tapesend-queue.json]
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {TAPESEND,notificationsFor,encodePublic,digestOf,endpointOf,checkGate,inboxEntries} from '../frontend/lib/tapesend.ts';

const API='https://nweta-api.delealufejoel.workers.dev/v1/proof/decisions?account='+TAPESEND.account;
const RPCS=['https://rpc.xlayer.tech','https://xlayer.drpc.org'];
const out=process.argv.includes('--out')?process.argv[process.argv.indexOf('--out')+1]:'docs/tapesend-queue.json';
const lc=a=>String(a).toLowerCase();
const call=async(url,method,params)=>{const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(20000)});const j=await r.json();if(j.error)throw Error(j.error.message);return j.result;};

/** A source event is authentic only if both providers return a successful receipt in the same block with a log from the agreement at that index. */
async function authentic(e){
  const receipts=await Promise.all(RPCS.map(u=>call(u,'eth_getTransactionReceipt',[e.txHash])));
  for(const r of receipts){
    if(!r||r.status!=='0x1')return 'no successful receipt';
    if(Number(BigInt(r.blockNumber))!==e.blockNumber||lc(r.blockHash)!==lc(e.blockHash))return 'block differs from the index';
    const log=r.logs.find(l=>Number(BigInt(l.logIndex))===e.logIndex);
    if(!log||lc(log.address)!==lc(TAPESEND.account))return 'no agreement log at that index';
  }
  if(lc(receipts[0].blockHash)!==lc(receipts[1].blockHash))return 'providers disagree';
  return null;
}

const gate=await checkGate(RPCS);
const source=await (await fetch(API,{signal:AbortSignal.timeout(20000)})).json();
assert.equal(lc(source.accounts?.[0]?.address),lc(TAPESEND.account),'Indexer returned another account');
const checked=[];
for(const e of source.items){const problem=await authentic(e);checked.push({e,problem});}
const verified=checked.filter(c=>!c.problem).map(c=>c.e);
const delivered=new Map();
for(const x of await inboxEntries(RPCS[0],endpointOf(TAPESEND.account)))if(lc(x.from)===lc(TAPESEND.container))delivered.set(lc(x.digest),(delivered.get(lc(x.digest))??0)+1);
const queue=notificationsFor(verified).map(n=>{const payload=encodePublic(n),digest=digestOf(payload);const count=delivered.get(lc(digest))??0;
  return {key:n.key,category:n.category,subject:n.subject,sourceTx:n.txHash,sourceBlock:n.blockNumber,digest,payloadBytes:(payload.length-2)/2,
    status:count===1?'delivered':count>1?'duplicate':'prepared (not sent)'};});
const result={preparedAt:new Date().toISOString(),mode:'preparation only: nothing is signed or sent',gate,
  sourceEvents:source.items.length,authenticated:verified.length,rejected:checked.filter(c=>c.problem).map(c=>({tx:c.e.txHash,problem:c.problem})),
  counts:Object.fromEntries(['delivered','prepared (not sent)','duplicate'].map(s=>[s,queue.filter(q=>q.status===s).length])),queue};
writeFileSync(out,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({gate:gate.ok,authenticated:result.authenticated,rejected:result.rejected.length,counts:result.counts},null,2));
