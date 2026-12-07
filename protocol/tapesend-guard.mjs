// Broadcast guard for the approved TapeSend notices: a localhost JSON-RPC relay in front of the X Layer RPC.
// The reviewed executor (bound by SHA-256 in docs/tapesend-approval.json) checks the hub implementation before signing.
// This relay repeats that check immediately before broadcast, without modifying the executor: every
// eth_sendRawTransaction is decoded and forwarded only if the pinned implementation and runtime code hash are confirmed on two
// independent operators at that moment, and the transaction is exactly one of the approved notices at an approved nonce.
// It never sees a key or a password; it only relays bytes that cast has already signed.
//   node protocol/tapesend-guard.mjs        (then run the executor with NWETA_TAPESEND_RPC=http://127.0.0.1:8549)
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {readFileSync,appendFileSync} from 'node:fs';
import {TAPESEND,checkGate} from '../frontend/lib/tapesend.ts';

const UPSTREAM=process.env.NWETA_GUARD_UPSTREAM??'https://rpc.xlayer.tech',SECOND='https://xlayer.drpc.org',PORT=Number(process.env.NWETA_GUARD_PORT??8549);
const FORK=/^http:\/\/127\.0\.0\.1:\d+$/.test(UPSTREAM);
if(!FORK&&UPSTREAM!=='https://rpc.xlayer.tech')throw Error('Upstream must be rpc.xlayer.tech or a localhost fork');
// Fork rehearsal only: the signer and nonce window may be overridden when the upstream is a localhost fork.
const OWNER=FORK&&process.env.NWETA_GUARD_FORK_OWNER?process.env.NWETA_GUARD_FORK_OWNER:'0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710';
const NONCES=FORK&&process.env.NWETA_GUARD_FORK_NONCES?process.env.NWETA_GUARD_FORK_NONCES.split('-').map(BigInt):[32n,38n],MAX_FEE=50_000_000n;
const LOG=FORK?'docs/tapesend-guard-fork.log':'docs/tapesend-guard.log';
const proposal=JSON.parse(readFileSync('docs/tapesend-proposal.json','utf8'));
const allowed=new Set(proposal.steps.map(s=>s.data.toLowerCase()));
const lc=a=>String(a??'').toLowerCase();
const log=e=>{const line=JSON.stringify({at:new Date().toISOString(),...e});appendFileSync(LOG,line+'\n');console.log(line);};
const upstream=async body=>{const r=await fetch(UPSTREAM,{method:'POST',headers:{'content-type':'application/json'},body,signal:AbortSignal.timeout(30000)});return r.text();};
const rpc=async(method,params)=>JSON.parse(await upstream(JSON.stringify({jsonrpc:'2.0',id:1,method,params}))).result;

async function admit(raw){
  const d=JSON.parse(execFileSync('cast',['decode-transaction',raw],{encoding:'utf8'}));const t=typeof d==='string'?JSON.parse(d):d;
  const v=x=>BigInt(x??0),nonce=v(t.nonce);
  const reasons=[];
  if(v(t.chainId)!==196n)reasons.push('chain');
  if(lc(t.from??t.signer)!==lc(OWNER))reasons.push('signer');
  if(lc(t.to)!==lc(TAPESEND.hub))reasons.push('destination');
  if(v(t.value)!==0n)reasons.push('value');
  if(!allowed.has(lc(t.input)))reasons.push('calldata is not an approved notice');
  if(v(t.maxFeePerGas)>MAX_FEE)reasons.push('max fee');
  if(nonce<NONCES[0]||nonce>NONCES[1])reasons.push('nonce outside 32-38');
  const latest=BigInt(await rpc('eth_getTransactionCount',[OWNER,'latest'])),pending=BigInt(await rpc('eth_getTransactionCount',[OWNER,'pending']));
  if(nonce!==latest||pending!==latest)reasons.push(`unexpected nonce (tx ${nonce}, latest ${latest}, pending ${pending})`);
  const gate=await checkGate([UPSTREAM,SECOND]);
  if(!gate.ok)reasons.push(gate.reason);
  return {hash:t.hash,nonce:String(nonce),reasons,gate:gate.reports};
}

const server=createServer(async(req,res)=>{
  let body='';for await(const c of req)body+=c;
  try{
    const msg=JSON.parse(body);
    if(msg.method==='eth_sendRawTransaction'){
      const a=await admit(msg.params[0]);
      if(a.reasons.length){
        log({event:'refused',hash:a.hash,nonce:a.nonce,reasons:a.reasons});
        res.writeHead(200,{'content-type':'application/json'});
        res.end(JSON.stringify({jsonrpc:'2.0',id:msg.id,error:{code:-32000,message:'Broadcast guard refused: '+a.reasons.join('; ')}}));return;
      }
      log({event:'admitted',hash:a.hash,nonce:a.nonce,gate:a.gate});
    }
    const out=await upstream(body);
    res.writeHead(200,{'content-type':'application/json'});res.end(out);
  }catch(e){res.writeHead(502,{'content-type':'application/json'});res.end(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32000,message:'guard: '+e.message}}));}
});
// The executor's fetch keeps idle sockets open; a server closing them first makes the next request fail before it arrives
// ("fetch failed"). Keep idle connections far longer than the gap between the executor's calls.
server.keepAliveTimeout=600_000;server.headersTimeout=601_000;
server.listen(PORT,'127.0.0.1',()=>console.log('TapeSend broadcast guard on http://127.0.0.1:'+PORT+' -> '+UPSTREAM));
