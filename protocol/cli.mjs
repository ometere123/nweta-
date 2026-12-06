#!/usr/bin/env node
// nweta: policy simulation, agreement inspection and acceptance, encrypted agent wallets.
// Never prints, logs or transmits a private key. Signing happens in the agent's own tool
// (cast, viem) from its encrypted keystore.
import {originals,alternatives,simulate,composite} from './catalog.mjs';
import {pack,encodeInputs} from './netlist.mjs';
import {readFileSync,writeFileSync,mkdirSync,existsSync,chmodSync} from 'node:fs';
import {homedir} from 'node:os';
import {join,resolve} from 'node:path';
import {createInterface} from 'node:readline';
import {inspectAgreement,acceptTransaction} from './agreement.mjs';
import {createKeystore,keystoreAddress} from './wallet.mjs';
import {preparePayment} from './intent.mjs';
import {TapeRpc} from './rpc.mjs';

const rpcUrl=process.env.NWETA_RPC_URL||'https://rpc.xlayer.tech';
const USDC='0xB6CEceAB302E2E4948951eE7843FC24E92933061';
const ACCEPT_GAS=80000n,PAYMENT_GAS=6_500_000n; // measured on the X Layer fork rehearsal (accept ~55k, execute ~6.1M)
const argv=process.argv.slice(2);
const flag=k=>{const i=argv.indexOf('--'+k);return i<0?undefined:argv[i+1];};
const positional=argv.filter((a,i)=>!a.startsWith('--')&&!(i>0&&argv[i-1].startsWith('--')));
const [command,id,arg,state]=positional;
const catalog=[...originals(),...alternatives()];
const json=x=>JSON.stringify(x,(_,v)=>typeof v==='bigint'?v.toString():v,2);
const isAddress=a=>/^0x[0-9a-fA-F]{40}$/.test(a??'');
async function rpc(method,params){
  const r=await fetch(rpcUrl,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(20000)});
  const j=await r.json();if(j.error)throw Error(j.error.message);return j.result;
}
const okb=w=>(Number(w)/1e18).toFixed(8);
// Hidden passphrase prompt (no echo). NWETA_KEYSTORE_PASSWORD is accepted for unattended setups.
function secret(prompt){
  if(process.env.NWETA_KEYSTORE_PASSWORD)return Promise.resolve(process.env.NWETA_KEYSTORE_PASSWORD);
  if(!process.stdin.isTTY)throw Error('No terminal for a hidden prompt; set NWETA_KEYSTORE_PASSWORD for unattended use');
  return new Promise(res=>{const rl=createInterface({input:process.stdin,output:process.stdout,terminal:true});
    rl._writeToOutput=s=>{if(s.includes(prompt))rl.output.write(prompt);};
    rl.question(prompt,a=>{rl.close();process.stdout.write('\n');res(a);});});
}
const usage=`Usage: nweta <command>
  list | compile ID [manifest.json] | simulate ID JSON [stateHex]
  wallet create [--out DIR]       new encrypted agent keystore; prints the public address only
  wallet address FILE              public address recorded in a keystore
  balance ADDRESS                  OKB (gas) and USDC balances on X Layer
  gas-plan ADDRESS [--payments N]  OKB the agent signer needs for acceptance and N payments
  inspect ACCOUNT                  exact agreement terms at a pinned block
  accept-tx ACCOUNT AGENT_ADDRESS  unsigned acceptance for the agent's own signer
  pay-tx ACCOUNT ACTOR AMOUNT [--recipient R] [--task 0x..] [--valid-for S]
                                   unsigned exact payment (amount in USDC) and its simulated decision
  verify TX_HASH ACCOUNT           replay a payment decision from its receipt against the registered circuits
  circuits                         the registered d8 mainnet circuits (X Layer 196)
Environment: NWETA_RPC_URL (default https://rpc.xlayer.tech)`;

try{
  if(command==='list')console.log(json(catalog.map(({netlist,...x})=>x)));
  else if(command==='compile'){
    const c=catalog.find(x=>x.id===id)||composite(id,JSON.parse(readFileSync(arg,'utf8')).circuits);
    console.log(json(c));
  }else if(command==='simulate'){
    const c=catalog.find(x=>x.id===id);if(!c)throw Error('Unknown primitive');
    const values=JSON.parse(arg),prior=state??pack(Array(c.nState).fill(0));
    console.log(json({id,source:'local simulation',input:encodeInputs(c.fields,values),prior,...simulate(c,values,prior)}));
  }else if(command==='wallet'&&id==='create'){
    const dir=resolve(flag('out')??join(homedir(),'.nweta','keystores'));
    const pw=await secret('Passphrase for the new agent keystore: ');
    if(!process.env.NWETA_KEYSTORE_PASSWORD&&await secret('Repeat the passphrase: ')!==pw)throw Error('Passphrases differ');
    const {address,keystore}=createKeystore(pw);
    mkdirSync(dir,{recursive:true,mode:0o700});
    const file=join(dir,address.toLowerCase()+'.json');
    if(existsSync(file))throw Error('Refusing to overwrite '+file);
    writeFileSync(file,JSON.stringify(keystore),{mode:0o600,flag:'wx'});try{chmodSync(file,0o600);}catch{}
    console.log(json({address,keystore:file,next:['Back up this file and its passphrase; Nweta cannot recover either.',
      'Give the owner this public address as the agent signer.',`Fund it with OKB for gas only: nweta gas-plan ${address}`,
      'Sign with: cast send <to> <data> --keystore '+file+' --rpc-url https://rpc.xlayer.tech']}));
  }else if(command==='wallet'&&id==='address'){
    console.log(keystoreAddress(JSON.parse(readFileSync(arg,'utf8'))));
  }else if(command==='balance'){
    if(!isAddress(id))throw Error('Provide an address');
    const [wei,usdc,chain,nonce]=await Promise.all([rpc('eth_getBalance',[id,'latest']),
      rpc('eth_call',[{to:USDC,data:'0x70a08231'+id.slice(2).toLowerCase().padStart(64,'0')},'latest']),rpc('eth_chainId',[]),rpc('eth_getTransactionCount',[id,'latest'])]);
    console.log(json({address:id,chainId:Number(chain),okb:okb(BigInt(wei)),usdc:(Number(BigInt(usdc))/1e6).toFixed(6),nonce:Number(BigInt(nonce))}));
  }else if(command==='gas-plan'){
    if(!isAddress(id))throw Error('Provide the agent signer address');
    const payments=BigInt(flag('payments')??'3');
    const [wei,block]=await Promise.all([rpc('eth_getBalance',[id,'latest']),rpc('eth_getBlockByNumber',['latest',false])]);
    const price=BigInt(block.baseFeePerGas)+1n,cap=price*3n;   // 3x headroom over the current base fee
    const need=(ACCEPT_GAS+PAYMENT_GAS*payments)*cap;
    const have=BigInt(wei);
    console.log(json({address:id,payments:Number(payments),currentBaseFeeWei:String(BigInt(block.baseFeePerGas)),
      requiredOkb:okb(need),balanceOkb:okb(have),topUpOkb:have>=need?'0':okb(need-have),
      note:'Gas only. The agent signer holds OKB for fees; spendable USDC stays in the agreement account. Nothing is funded automatically.'}));
  }else if(command==='inspect'){
    console.log(json(await inspectAgreement(id,{rpcUrl})));
  }else if(command==='accept-tx'){
    const s=await inspectAgreement(id,{rpcUrl});const tx=acceptTransaction(s,arg);
    console.log(json({...tx,terms:s.terms,sign:'cast send '+tx.to+' '+tx.data+' --keystore <agent-keystore.json> --rpc-url '+rpcUrl}));
  }else if(command==='pay-tx'){
    const r=await preparePayment({account:id,actor:arg,amount:state,recipient:flag('recipient'),task:flag('task'),validFor:Number(flag('valid-for')??300),rpcUrl});
    console.log(json({...r,sign:'cast send '+r.transaction.to+' '+r.transaction.data+' --keystore <actor-keystore.json> --rpc-url '+rpcUrl}));
  }else if(command==='verify'){
    console.log(json(await new TapeRpc(rpcUrl).replayDecision(id,arg)));
  }else if(command==='circuits'){
    console.log(json({chainId:196,processor:'0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355',usdc:USDC,
      circuits:{duplicateGuard:38,financialBrake:39,sumBlock:40,sum:41,compare:42,root:43},root:{id:43,inputs:197,outputs:2,stateBits:1}}));
  }else if(command==='--version'||command==='version'){
    console.log(JSON.parse(readFileSync(new URL('./package.json',import.meta.url),'utf8')).version);
  }else{console.error(usage);process.exitCode=command?1:0;}
}catch(e){console.error(e.message);process.exitCode=1;}
