#!/usr/bin/env node
// Nweta local MCP server (stdio, JSON-RPC 2.0). Policy discovery, circuit inspection, local
// simulation, read-only mainnet evaluation, agreement inspection, unsigned payment preparation and
// decision verification. It never signs, never holds a key and never sends a transaction.
import {createInterface} from 'node:readline';
import {readFileSync} from 'node:fs';
import {originals,alternatives,simulate} from './catalog.mjs';
import {pack} from './netlist.mjs';
import {discoverOffer} from './x402.mjs';
import {listRegistered,evaluateRegistered} from './registered.mjs';
import {inspectAgreement} from './agreement.mjs';
import {preparePayment} from './intent.mjs';
import {TapeRpc} from './rpc.mjs';

const {NWETA_X402_RESOURCE:resource,NWETA_X402_RECIPIENT:recipient,NWETA_X402_MAX_AMOUNT:maxAmount,
  NWETA_X402_BUYER_TOKEN:buyerToken}=process.env;
const rpcUrl=process.env.NWETA_RPC_URL||'https://rpc.xlayer.tech';
const version=(()=>{try{return JSON.parse(readFileSync(new URL('./package.json',import.meta.url),'utf8')).version;}catch{return '0.1.0';}})();
const VERSIONS=['2025-06-18','2025-03-26','2024-11-05'];
const catalog=[...originals(),...alternatives()];
const addr={type:'string',pattern:'^0x[0-9a-fA-F]{40}$'};
const obj=(properties={},required=[])=>({type:'object',properties,required,additionalProperties:false});
const tools=[
 {name:'list_policies',description:'List the local Nweta circuit designs (definitions, not deployed addresses).',inputSchema:obj()},
 {name:'inspect_circuit',description:'Show one local design: fields, state bits, gate count and packed netlist.',inputSchema:obj({id:{type:'string'}},['id'])},
 {name:'simulate_policy',description:'Simulate one local primitive. Not payment authorization.',inputSchema:obj({id:{type:'string'},values:{type:'object'},state:{type:'string'}},['id','values'])},
 {name:'list_registered_circuits',description:'The six d8 circuits registered on X Layer mainnet (38-43) with pinned identities.',inputSchema:obj()},
 {name:'evaluate_registered_circuit',description:'Read-only mainnet eth_call of a registered circuit after verifying its pinned identity. Moves no money.',
  inputSchema:obj({id:{type:'string',enum:['38','39','40','41','42','43']},inputs:{type:'string'},state:{type:'string'}},['id','inputs'])},
 {name:'inspect_agreement',description:'Read an agreement account\'s exact public terms and state at one pinned block.',inputSchema:obj({account:addr},['account'])},
 {name:'prepare_payment',description:'Prepare an UNSIGNED exact payment for the owner or agent and simulate the decision. Does not sign or send.',
  inputSchema:obj({account:addr,actor:addr,amount:{type:'string',pattern:'^\\d+(\\.\\d{1,6})?$'},recipient:addr},['account','actor','amount'])},
 {name:'verify_decision',description:'Replay a payment decision from its X Layer receipt against the registered circuits.',
  inputSchema:obj({transactionHash:{type:'string',pattern:'^0x[0-9a-fA-F]{64}$'},account:addr},['transactionHash','account'])},
];
if(resource&&recipient&&maxAmount)tools.push({name:'inspect_purchase',description:'Read the price of the operator-configured paid resource. Does not purchase.',inputSchema:obj()});

function validate(tool,args){
  if(typeof args!=='object'||args===null||Array.isArray(args))throw Error('Invalid arguments');
  const s=tool.inputSchema;
  for(const k of Object.keys(args))if(!(k in s.properties))throw Error('Invalid arguments: unexpected '+k);
  for(const k of s.required)if(args[k]===undefined)throw Error('Invalid arguments: missing '+k);
  for(const [k,v] of Object.entries(args)){const p=s.properties[k];
    if(p.type==='string'&&(typeof v!=='string'||v.length>4096||(p.pattern&&!new RegExp(p.pattern).test(v))||(p.enum&&!p.enum.includes(v))))throw Error('Invalid arguments: '+k);
    if(p.type==='object'&&(typeof v!=='object'||v===null||Array.isArray(v)))throw Error('Invalid arguments: '+k);}
}
async function run(name,args){
 const tool=tools.find(t=>t.name===name);if(!tool)throw Error('Unknown tool');validate(tool,args);
 if(name==='list_policies')return catalog.map(({id,name,fields,nState,gateCount})=>({id,name,fields,nState,gateCount,status:'local design'}));
 if(name==='inspect_circuit'){const c=catalog.find(x=>x.id===args.id);if(!c)throw Error('Unknown circuit');const {netlist,...rest}=c;return {...rest,netlist,source:'local definition'};}
 if(name==='simulate_policy'){const c=catalog.find(x=>x.id===args.id);if(!c)throw Error('Unknown circuit');const state=args.state??pack(Array(c.nState).fill(0));return {...simulate(c,args.values,state),source:'local simulation only'};}
 if(name==='list_registered_circuits')return listRegistered();
 if(name==='evaluate_registered_circuit')return evaluateRegistered(args.id,args.inputs,args.state,{rpcUrl});
 if(name==='inspect_agreement')return inspectAgreement(args.account,{rpcUrl});
 if(name==='prepare_payment')return preparePayment({...args,rpcUrl});
 if(name==='verify_decision')return new TapeRpc(rpcUrl).replayDecision(args.transactionHash,args.account);
 if(name==='inspect_purchase'){
  const fetcher=(url,options)=>{const headers=new Headers(options.headers);if(buyerToken)headers.set('Authorization','Bearer '+buyerToken);return fetch(url,{...options,headers});};
  const offer=await discoverOffer({resource,recipient,maxAmount,allowedResources:[new URL(resource).href],fetcher});
  return {resource:offer.resource.url,network:offer.accepted.network,asset:offer.accepted.asset,recipient,amountBaseUnits:String(offer.amount)};
 }
 throw Error('Unknown tool');
}
const text=x=>JSON.stringify(x,(_,v)=>typeof v==='bigint'?v.toString():v);
const send=x=>process.stdout.write(JSON.stringify(x)+'\n');
const input=createInterface({input:process.stdin,crlfDelay:Infinity});
for await(const line of input){
 if(!line.trim())continue;
 let req;try{
  if(line.length>100000)throw Error('Request too large');req=JSON.parse(line);if(req.jsonrpc!=='2.0')throw Error('Invalid JSON-RPC');if(req.id===undefined)continue;
  let result;
  switch(req.method){
   case 'initialize':{const v=req.params?.protocolVersion;result={protocolVersion:VERSIONS.includes(v)?v:VERSIONS[0],capabilities:{tools:{listChanged:false}},
     serverInfo:{name:'nweta-mcp-local',version},instructions:'Read-only Nweta tools. Nothing here signs or moves funds; payments are signed only by the actor\'s own signer.'};break;}
   case 'ping':result={};break;
   case 'tools/list':result={tools};break;
   case 'tools/call':try{result={content:[{type:'text',text:text(await run(req.params?.name,req.params?.arguments??{}))}]};}catch(e){result={isError:true,content:[{type:'text',text:e.message}]};}break;
   default:send({jsonrpc:'2.0',id:req.id,error:{code:-32601,message:'Method not found'}});continue;
  }
  send({jsonrpc:'2.0',id:req.id,result});
 }catch(e){send({jsonrpc:'2.0',id:req?.id??null,error:{code:-32600,message:e.message}});}
}
