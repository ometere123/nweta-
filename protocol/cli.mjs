#!/usr/bin/env node
import {originals,alternatives,reference,simulate,composite,compositionSpecs} from './catalog.mjs';
import {pack,encodeInputs} from './netlist.mjs';
import {readFileSync} from 'node:fs';
import {inspectAgreement,acceptTransaction} from './agreement.mjs';
const rpcUrl=process.env.NWETA_RPC_URL;
const [command,id,arg,state]=process.argv.slice(2);
const catalog=[...originals(),...alternatives()];
const json=x=>JSON.stringify(x,(_,v)=>typeof v==='bigint'?v.toString():v,2);
try {
 if(command==='list')console.log(json(catalog.map(({netlist,...x})=>x)));
 else if(command==='compile'){
  const c=catalog.find(x=>x.id===id)||composite(id,JSON.parse(readFileSync(arg,'utf8')).circuits);
  console.log(json(c));
 }else if(command==='simulate'){
  const c=catalog.find(x=>x.id===id);if(!c)throw Error('Unknown primitive');
  const values=JSON.parse(arg),prior=state??pack(Array(c.nState).fill(0));
  console.log(json({id,source:'local simulation',input:encodeInputs(c.fields,values),prior,...simulate(c,values,prior)}));
 }else if(command==='inspect'){
  console.log(json(await inspectAgreement(id,rpcUrl?{rpcUrl}:{})));
 }else if(command==='accept-tx'){
  // Prints an UNSIGNED transaction for the agent's own signer, e.g.:
  // cast send <to> <data> --account nweta-agent --rpc-url https://rpc.xlayer.tech
  const s=await inspectAgreement(id,rpcUrl?{rpcUrl}:{});const tx=acceptTransaction(s,arg);
  console.log(json({...tx,sign:'cast send '+tx.to+' '+tx.data+' --account <your-agent-keystore> --rpc-url https://rpc.xlayer.tech'}));
 }else throw Error('Usage: list | compile ID [manifest.json] | simulate ID JSON [stateHex] | inspect ACCOUNT | accept-tx ACCOUNT AGENT_ADDRESS');
}catch(e){console.error(e.message);process.exitCode=1;}
