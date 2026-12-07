// Fork rehearsal of protocol/tapesend-guard.mjs: the broadcast guard re-checks the hub implementation at broadcast time
// and admits only approved notices at the expected nonce. Local Anvil fork only.
import assert from 'node:assert/strict';
import {spawn,spawnSync,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {TAPESEND} from '../frontend/lib/tapesend.ts';

const FPORT=8550,GPORT=8551,FORK='http://127.0.0.1:'+FPORT,GUARD='http://127.0.0.1:'+GPORT;
const OWNER='0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710',TEST='0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';
const KEY=execFileSync('cast',['wallet','private-key','--mnemonic','test test test test test test test test test test test junk','--mnemonic-index','0'],{encoding:'utf8'}).trim();
const call=async(url,m,p=[])=>{const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:m,params:p})});return r.json();};
const rpc=async(m,p)=>{const j=await call(FORK,m,p);if(j.error)throw Error(j.error.message);return j.result;};
const cast=(...a)=>execFileSync('cast',a.map(String),{encoding:'utf8'}).trim();
const proposal=JSON.parse(readFileSync('docs/tapesend-proposal.json','utf8'));
const evidence=[];
const sign=(data,nonce,extra=[])=>cast('mktx','--private-key',KEY,'--chain','196','--rpc-url',FORK,'--nonce',nonce,'--gas-limit','300000','--gas-price','50000000','--priority-gas-price','1',...extra,TAPESEND.hub,data).match(/0x02[0-9a-fA-F]+/)[0];
async function expect(label,raw,ok){
  const j=await call(GUARD,'eth_sendRawTransaction',[raw]);
  if(ok)assert.ok(j.result,label+': '+JSON.stringify(j.error));else assert.match(j.error?.message??'',/Broadcast guard refused/,label+': '+JSON.stringify(j));
  evidence.push({label,result:ok?'admitted '+j.result:j.error.message});
  if(ok){for(let i=0;i<20;i++){if(await rpc('eth_getTransactionReceipt',[j.result]))break;await delay(300);}}
}
const anvil=spawn('anvil',['--fork-url','https://rpc.xlayer.tech','--port',String(FPORT),'--silent'],{stdio:'ignore'});
let guard;
try{
  for(let i=0;i<60;i++){try{await rpc('web3_clientVersion');break}catch{await delay(1000)}}
  await rpc('anvil_impersonateAccount',[OWNER]);await rpc('anvil_setBalance',[OWNER,'0x'+(10n**17n).toString(16)]);
  await rpc('eth_sendTransaction',[{from:OWNER,to:TAPESEND.processor,data:cast('calldata','transferFrom(address,address,uint256)',OWNER,TEST,'43')}]);
  await rpc('anvil_setBalance',[TEST,'0x'+(10n**16n).toString(16)]);
  const n0=BigInt(await rpc('eth_getTransactionCount',[TEST,'latest']));
  guard=spawn(process.execPath,['protocol/tapesend-guard.mjs'],{env:{...process.env,NODE_NO_WARNINGS:'1',NWETA_GUARD_UPSTREAM:FORK,NWETA_GUARD_PORT:String(GPORT),NWETA_GUARD_FORK_OWNER:TEST,NWETA_GUARD_FORK_NONCES:`${n0}-${n0+6n}`},stdio:['ignore','inherit','inherit']});
  for(let i=0;i<30;i++){try{await call(GUARD,'eth_blockNumber');break}catch{await delay(500)}}
  const s=proposal.steps;
  await expect('refuses calldata that is not an approved notice',sign(s[0].data.slice(0,400)+(s[0].data[400]==='a'?'b':'a')+s[0].data.slice(401),n0),false);
  await expect('refuses a non-zero value',sign(s[0].data,n0,['--value','1']),false);
  await expect('refuses a future nonce',sign(s[0].data,n0+1n),false);
  const slot=await rpc('eth_getStorageAt',[TAPESEND.hub,TAPESEND.implementationSlot,'latest']);
  await rpc('anvil_setStorageAt',[TAPESEND.hub,TAPESEND.implementationSlot,'0x000000000000000000000000dcc57797089ebd9f26e686379a4323f353a3f9c6']);for(let i=0;i<3;i++)await rpc('evm_mine');
  const signedBefore=sign(s[0].data,n0);
  await expect('implementation changed after signing: refused at broadcast',signedBefore,false);
  await rpc('anvil_setStorageAt',[TAPESEND.hub,TAPESEND.implementationSlot,slot]);for(let i=0;i<3;i++)await rpc('evm_mine');
  await expect('admits the approved notice at the expected nonce',signedBefore,true);
  await expect('refuses a replay of the delivered notice at a stale nonce',sign(s[0].data,n0),false);
  await expect('admits the next approved notice',sign(s[1].data,n0+1n),true);
  const raw=sign(s[2].data,n0+2n);
  await rpc('evm_setAutomine',[false]);
  const pend=await call(FORK,'eth_sendRawTransaction',[raw]);assert.ok(pend.result);
  await expect('refuses while another transaction is pending',sign(s[3].data,n0+3n),false);
  await rpc('evm_mine');await rpc('evm_setAutomine',[true]);void raw;
  writeFileSync('docs/tapesend-guard-rehearsal.json',JSON.stringify({checks:evidence.length,evidence},null,2)+'\n');
  console.log(JSON.stringify({ok:true,checks:evidence.length},null,2));
}finally{guard?.kill();anvil.kill();}
