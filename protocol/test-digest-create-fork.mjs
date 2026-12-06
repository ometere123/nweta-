// Fork test for signCreateByDigest: a contract creation too long for a Windows command line is signed
// by cast over its EIP-1559 digest (disposable keystore) and broadcast as raw bytes. Nothing touches mainnet.
//   node protocol/test-digest-create-fork.mjs [port]
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {signCreateByDigest} from './stage-three.mjs';

const port=process.argv[2]??'8681',url='http://127.0.0.1:'+port;
const rpc=async(method,params=[])=>{const j=await (await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})).json();if(j.error)throw Error(j.error.message);return j.result;};
const anvil=spawn('anvil',['--fork-url','https://rpc.xlayer.tech','--port',port,'--silent'],{stdio:'ignore'});
const dir=mkdtempSync(join(tmpdir(),'nweta-digest-'));
const results=[];const check=(n,ok,d='')=>{results.push({name:n,ok});console.log((ok?'PASS ':'FAIL ')+n+(ok?'':' :: '+d));if(!ok)process.exitCode=1;};
try{
  for(let i=0;i<90;i++){try{if(await rpc('eth_chainId'))break;}catch{}await delay(1000);}
  const pw=join(dir,'pw.txt');writeFileSync(pw,'fork-test-only-'+Date.now());
  const made=execFileSync('cast',['wallet','new',dir,'--unsafe-password',readFileSync(pw,'utf8')],{encoding:'utf8'});
  const from=made.match(/0x[0-9a-fA-F]{40}/)[0];
  const keystore=join(dir,readdirSync(dir).find(f=>!f.endsWith('.txt')));
  await rpc('anvil_setBalance',[from,'0xde0b6b3a7640000']);
  const record=JSON.parse(readFileSync('docs/xlayer-stage-three-account.json','utf8'));
  const row=record.transactions.at(-1);
  check('the account creation data exceeds the Windows command-line limit',row.unsignedTransaction.data.length>32767,row.unsignedTransaction.data.length);
  const base=BigInt((await rpc('eth_getBlockByNumber',['latest',false])).baseFeePerGas);
  const u={...row.unsignedTransaction,nonce:await rpc('eth_getTransactionCount',[from,'latest']),maxFeePerGas:'0x'+(base*2n+1n).toString(16),maxPriorityFeePerGas:'0x1'};
  const chain={r:rpc};
  const wrong=await signCreateByDigest(chain,u,{signerArgs:['--keystore',keystore,'--password-file',pw],from:'0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710'});
  check('a signature from another key is refused before broadcast',typeof wrong==='object'&&/does not recover/.test(wrong.refused??''),JSON.stringify(wrong));
  const hash=await signCreateByDigest(chain,u,{signerArgs:['--keystore',keystore,'--password-file',pw],from});
  check('cast signs the digest and the raw transaction is accepted',typeof hash==='string'&&/^0x[0-9a-f]{64}$/.test(hash),JSON.stringify(hash));
  let receipt;for(let i=0;i<60&&!receipt;i++){receipt=await rpc('eth_getTransactionReceipt',[hash]);if(!receipt){await rpc('evm_mine').catch(()=>{});await delay(500);}}
  const tx=await rpc('eth_getTransactionByHash',[hash]);
  check('the broadcast transaction has exactly the record fields',tx.type==='0x2'&&tx.to===null&&tx.input===u.data&&BigInt(tx.gas)===BigInt(u.gas)&&
    BigInt(tx.maxFeePerGas)===BigInt(u.maxFeePerGas)&&BigInt(tx.maxPriorityFeePerGas)===1n&&BigInt(tx.value)===0n&&tx.from.toLowerCase()===from.toLowerCase()&&BigInt(tx.chainId)===196n);
  // The constructor only accepts the named owner as sender, so a disposable key's creation is mined and reverts.
  check('the raw transaction executes: mined, and the constructor owner guard reverts for a non-owner sender',receipt.status==='0x0'&&BigInt(receipt.gasUsed)>21000n,receipt.status);
  const owner=await rpc('eth_call',[{from:'0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710',data:u.data,gas:u.gas},'latest']);
  check('the same creation simulated from the deployer succeeds (returns runtime code)',owner.length>1000,owner.length);
  writeFileSync('docs/digest-create-fork-test.json',JSON.stringify({evidence:'Anvil fork of X Layer, disposable keystore',at:new Date().toISOString(),dataChars:u.data.length,passed:results.filter(r=>r.ok).length,failed:results.filter(r=>!r.ok).length,results},null,2)+'\n');
}catch(e){console.error(e);process.exitCode=1;}
finally{anvil.kill();if(process.platform==='win32')spawn('taskkill',['/pid',String(anvil.pid),'/T','/F']);await delay(500);rmSync(dir,{recursive:true,force:true});
  console.log(results.filter(r=>r.ok).length+' passed, '+results.filter(r=>!r.ok).length+' failed');}
