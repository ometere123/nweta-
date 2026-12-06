// Client for a running Nweta signer session. It can only ask; the session decides.
// Agent operations use the agent token in signer-session.json. Operator operations (stop, revoke,
// reconcile) need the operator token in signer-operator.json, which agent tools are never given.
import {readFileSync,existsSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {request} from 'node:http';
import {sessionPath} from './daemon.mjs';

export function connectSigner({file=sessionPath(),operatorFile=join(dirname(file),'signer-operator.json')}={}){
  async function call(method,path,body,which=file){
    if(!existsSync(which))throw Error(which===file?'No signer session is running. The operator starts one with: npx @nweta/signer start …':'Operator credentials are not available to this process');
    const s=JSON.parse(readFileSync(which,'utf8'));
    // node:http rather than fetch: a purchase waits for finality, which can exceed fetch's 300 s header timeout.
    const data=body?JSON.stringify(body):undefined;
    const {status,text}=await new Promise((resolve,reject)=>{
      const req=request({host:'127.0.0.1',port:s.port,path,method,timeout:15*60*1000,
        headers:{Authorization:'Bearer '+s.token,'Content-Type':'application/json',...(data?{'Content-Length':Buffer.byteLength(data)}:{})}},res=>{
        let t='';res.setEncoding('utf8');res.on('data',c=>t+=c);res.on('end',()=>resolve({status:res.statusCode,text:t}));});
      req.on('timeout',()=>req.destroy(Error('Signer request timed out')));req.on('error',reject);
      if(data)req.write(data);req.end();
    });
    const j=JSON.parse(text);if(status<200||status>=300)throw Error(j.error??('Signer refused ('+status+')'));return j;
  }
  const key=id=>id??('req-'+randomUUID());
  return {
    status:()=>call('GET','/status'),
    /** Pay the agreement's payout recipient under its taskScope. amount: decimal USDC. */
    pay:({amount,id})=>call('POST','/pay',{amount:String(amount),id:key(id)}),
    accept:({id}={})=>call('POST','/accept',{id:key(id)}),
    purchase:({id}={})=>call('POST','/x402',{id:key(id)}),
    /** Redeem an already-paid x402 purchase again. Never pays. */
    resume:({id})=>call('POST','/x402/resume',{id}),
    /** Operator: revoke the agent's authority on the pinned agreement. */
    revoke:({id}={})=>call('POST','/revoke',{id:key(id)},operatorFile),
    /** Operator: reconcile unresolved broadcasts from chain state. */
    reconcile:()=>call('POST','/reconcile',undefined,operatorFile),
    /** Operator: stop the session. A request in progress finishes first. */
    stop:()=>call('POST','/stop',undefined,operatorFile),
  };
}

/**
 * A signer for @nweta/tools policyGatedSigner. It ignores any transaction a model produced and
 * asks the session to build, check and sign the exact payment itself.
 */
export function sessionSigner(opts){
  const c=connectSigner(opts);
  // Receives the intent policyGatedSigner passes: {amount: micro-USDC string, ...}. Only the amount
  // (and an optional idempotency id) is forwarded; recipient, task and account come from the session.
  return async intent=>{
    const micro=String(intent?.amount??'');
    if(!/^[1-9][0-9]{0,9}$/.test(micro))throw Error('Intent amount must be micro-USDC');
    const amount=(BigInt(micro)/1000000n)+'.'+String(BigInt(micro)%1000000n).padStart(6,'0');
    return c.pay({amount,id:intent.id});
  };
}
