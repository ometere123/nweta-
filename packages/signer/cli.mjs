#!/usr/bin/env node
// nweta-signer: operator commands for the restricted local signer.
import {readFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {decryptKeystore} from '@nweta/policy-sdk/wallet';
import {startSigner,sessionLimits,resolveJournal,stateDir} from './daemon.mjs';
import {connectSigner} from './client.mjs';
import {serveStdio} from './mcp.mjs';

const usage=`Usage: nweta-signer <command>
  start --keystore FILE --account ADDRESS --terms 0xTERMS --max-total USDC --max-payment USDC
        --max-gas-okb OKB [--duration SECONDS] [--max-fee-wei WEI] [--x402-resource URL]
        [--x402-buyer-token-file FILE] [--rpc URL]
      Unlocks the agent keystore at a hidden prompt in THIS terminal and serves one bounded session.
      Ctrl+C, 'nweta-signer stop' or the session expiry ends it immediately.
  status                 the running session's limits and spending
  stop                   end the running session (a request in progress finishes first)
  reconcile              re-check unresolved broadcasts against the chain and unlock if verified
  resume-x402 --id KEY   redeem an already-paid x402 purchase again (never pays)
  revoke                 the agent revokes its own authority on the pinned agreement (operator only)
  resolve --account A --hash 0x.. --reason TEXT [--rpc URL]
                         record an ambiguous broadcast as checked, after you looked it up on the explorer
  mcp                    stdio MCP server exposing only the session's restricted tools to an agent client
The passphrase is never accepted as an argument, environment variable or MCP input.`;

function opts(rest){const o={};for(let i=0;i<rest.length;i+=2){if(!rest[i].startsWith('--'))throw Error('Bad option '+rest[i]);o[rest[i].slice(2)]=rest[i+1];}return o;}
function hidden(prompt){
  if(!process.stdin.isTTY)throw Error('The passphrase prompt needs an interactive terminal');
  return new Promise(res=>{const rl=createInterface({input:process.stdin,output:process.stdout,terminal:true});
    rl._writeToOutput=s=>{if(s.includes(prompt))rl.output.write(prompt);};
    rl.question(prompt,a=>{rl.close();process.stdout.write('\n');res(a);});});
}

const [command,...rest]=process.argv.slice(2);
try{
  if(command==='start'){
    const o=opts(rest);
    for(const k of ['keystore','account','terms','max-total','max-payment','max-gas-okb'])if(!o[k])throw Error('--'+k+' is required\n'+usage);
    const limits=sessionLimits({maxTotal:o['max-total'],maxPayment:o['max-payment'],maxGasOkb:o['max-gas-okb'],duration:o.duration??'3600',maxFeePerGasWei:o['max-fee-wei']});
    const keystore=JSON.parse(readFileSync(o.keystore,'utf8'));
    let buyerToken;
    if(o['x402-buyer-token-file'])buyerToken=readFileSync(o['x402-buyer-token-file'],'utf8').trim();
    const key=decryptKeystore(keystore,await hidden('Agent keystore passphrase: '));
    const session=await startSigner(key,{account:o.account,terms:o.terms,rpcUrl:o.rpc??process.env.NWETA_RPC_URL??'https://rpc.xlayer.tech',limits,
      x402:o['x402-resource']?{resource:o['x402-resource'],buyerToken}:undefined,
      onEvent:e=>console.log('['+new Date().toISOString()+'] '+e.event+(e.kind?' '+e.kind:'')+(e.hash?' '+e.hash:'')+(e.reason?' — '+e.reason:''))});
    const s=session.status();
    console.log(`Signer session active for agent ${s.agent} on ${s.account} until ${s.expiresAt}.`);
    console.log(`Limits: ${Number(s.limitMicroUsdc)/1e6} USDC total, ${Number(s.maxPaymentMicroUsdc)/1e6} USDC per payment, ${Number(s.gasLimitWei)/1e18} OKB gas.`);
    for(const n of session.startup.notes)console.log('Reconciled: '+n);
    if(s.locked)console.log('LOCKED: '+s.locked);
    console.log('Press Ctrl+C to stop immediately.');
    const end=()=>{session.stop('operator interrupt');process.exit(0);};
    process.on('SIGINT',end);process.on('SIGTERM',end);
  }else if(command==='status')console.log(JSON.stringify(await connectSigner().status(),null,2));
  else if(command==='revoke')console.log(JSON.stringify(await connectSigner().revoke({id:'revoke-'+Date.now()})));
  else if(command==='reconcile')console.log(JSON.stringify(await connectSigner().reconcile(),null,2));
  else if(command==='resume-x402'){const o=opts(rest);if(!o.id)throw Error('--id is required');console.log(JSON.stringify(await connectSigner().resume({id:o.id}),null,2));}
  else if(command==='stop'){console.log(JSON.stringify(await connectSigner().stop()));}
  else if(command==='resolve'){const o=opts(rest);console.log(JSON.stringify(await resolveJournal({account:o.account,hash:o.hash,reason:o.reason,rpcUrl:o.rpc})));}
  else if(command==='mcp')serveStdio();
  else console.log(usage+'\nState directory: '+stateDir());
}catch(e){console.error(e.message);process.exit(1);}
