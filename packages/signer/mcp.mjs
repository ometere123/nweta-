// nweta-signer mcp: a local stdio MCP server whose only financial power is to ASK the operator's
// running signer session. Tools cannot choose the account, recipient, task, gas or chain, cannot sign
// arbitrary transactions or messages, and never see a key or passphrase.
import {createInterface} from 'node:readline';
import {connectSigner} from './client.mjs';

const VERSION='0.1.0';
const PROTOCOLS=['2025-06-18','2025-03-26','2024-11-05'];
const tools=[
  {name:'signer_status',description:'Current signer session: agent, pinned agreement account and terms, remaining session budget, gas used, expiry, lock state. Read-only.',
    inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'accept_agreement',description:'Accept the pinned agreement terms with the agent signer. Only accept(pinnedTerms) on the pinned account can be signed.',
    inputSchema:{type:'object',properties:{idempotencyKey:{type:'string',minLength:8,maxLength:80}},required:['idempotencyKey'],additionalProperties:false}},
  {name:'pay_agreement_recipient',description:'Ask the signer to pay the agreement\'s fixed payout recipient under its accepted task. The session re-reads the chain, simulates, enforces the agreement and session limits, and refuses anything outside them. Amount is decimal USDC, e.g. "0.03". Reuse the same idempotencyKey when retrying; never invent a new one for the same payment.',
    inputSchema:{type:'object',properties:{amount:{type:'string',pattern:'^[0-9]+(\\.[0-9]{1,6})?$'},idempotencyKey:{type:'string',minLength:8,maxLength:80}},required:['amount','idempotencyKey'],additionalProperties:false}},
  {name:'buy_x402_resource',description:'Buy the one x402 resource the operator allowed for this session: discover the 402 offer, check its exact price and recipient, pay through the agreement, wait for finality, sign only the matching receipt attribution, and return the protected content.',
    inputSchema:{type:'object',properties:{idempotencyKey:{type:'string',minLength:8,maxLength:80}},required:['idempotencyKey'],additionalProperties:false}},
  {name:'resume_x402_purchase',description:'Resume an x402 purchase that was already paid with this idempotencyKey (for example after an interruption): redeem the existing payment and return the content. It never pays.',
    inputSchema:{type:'object',properties:{idempotencyKey:{type:'string',minLength:8,maxLength:80}},required:['idempotencyKey'],additionalProperties:false}},
];

// The MCP client is given no operator credentials: stop, revoke and reconcile stay with the operator.
export function handler(client=connectSigner({operatorFile:''})){
  return async function handle(msg){
    const {id,method,params}=msg;
    if(method==='initialize'){
      const v=PROTOCOLS.includes(params?.protocolVersion)?params.protocolVersion:PROTOCOLS[0];
      return {jsonrpc:'2.0',id,result:{protocolVersion:v,capabilities:{tools:{}},serverInfo:{name:'nweta-signer',version:VERSION},
        instructions:'Payments go only to the agreement payout under its task, within the operator session. A refusal is final for that request.'}};
    }
    if(method==='notifications/initialized'||id===undefined)return null;
    if(method==='ping')return {jsonrpc:'2.0',id,result:{}};
    if(method==='tools/list')return {jsonrpc:'2.0',id,result:{tools}};
    if(method==='tools/call'){
      const {name,arguments:a={}}=params??{};
      const tool=tools.find(t=>t.name===name);
      if(!tool)return {jsonrpc:'2.0',id,error:{code:-32602,message:'Unknown tool'}};
      const allowed=Object.keys(tool.inputSchema.properties);
      const extra=Object.keys(a).filter(k=>!allowed.includes(k));
      const text=v=>({jsonrpc:'2.0',id,result:{content:[{type:'text',text:typeof v==='string'?v:JSON.stringify(v,null,2)}],...(v?.error?{isError:true}:{})}});
      if(extra.length)return {jsonrpc:'2.0',id,result:{isError:true,content:[{type:'text',text:'Refused: unexpected arguments '+extra.join(', ')+'. Recipient, task, account and gas are fixed by the operator session.'}]}};
      try{
        if(name==='signer_status')return text(await client.status());
        if(name==='accept_agreement')return text(await client.accept({id:a.idempotencyKey}));
        if(name==='pay_agreement_recipient'){
          if(typeof a.amount!=='string'||!/^[0-9]+(\.[0-9]{1,6})?$/.test(a.amount))throw Error('Amount must be decimal USDC with at most 6 decimals');
          return text(await client.pay({amount:a.amount,id:a.idempotencyKey}));
        }
        if(name==='buy_x402_resource')return text(await client.purchase({id:a.idempotencyKey}));
        if(name==='resume_x402_purchase')return text(await client.resume({id:a.idempotencyKey}));
      }catch(e){return {jsonrpc:'2.0',id,result:{isError:true,content:[{type:'text',text:'Refused: '+e.message}]}};}
    }
    return {jsonrpc:'2.0',id,error:{code:-32601,message:'Method not found'}};
  };
}

export function serveStdio(){
  const handle=handler();
  const rl=createInterface({input:process.stdin});
  rl.on('line',async line=>{
    let msg;try{msg=JSON.parse(line);}catch{process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}})+'\n');return;}
    const out=await handle(msg);if(out)process.stdout.write(JSON.stringify(out)+'\n');
  });
}
