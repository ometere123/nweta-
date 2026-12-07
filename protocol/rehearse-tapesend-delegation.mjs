// Fork test: does the accepted hub implementation honour any delegated sender for circuit 43? Local Anvil fork only.
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {TAPESEND,endpointOf,encodePublic} from '../frontend/lib/tapesend.ts';
const PORT=8552,URL='http://127.0.0.1:'+PORT,OWNER='0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710',OP='0x70997970C51812dc3A010C7d01b50e0d17dc79C8';
const rpc=async(m,p=[])=>{const r=await fetch(URL,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:m,params:p})});return r.json();};
const cast=(...a)=>execFileSync('cast',a.map(String),{encoding:'utf8'}).trim();
const send=cast('calldata','send(address,uint256,bytes32,bytes32,bytes)',TAPESEND.processor,'43',endpointOf(TAPESEND.account),'0x'+'0'.repeat(64),encodePublic({subject:'delegation probe',body:'fork only'}));
const notHolder=cast('sig','NotHolder()');
const results=[];
async function probe(label,from){const j=await rpc('eth_call',[{from,to:TAPESEND.hub,data:send},'latest']);const out=j.error?String(j.error.data??j.error.message):'success';results.push({label,from,result:out.includes(notHolder.slice(2))?'NotHolder()':out});return out;}
const anvil=spawn('anvil',['--fork-url','https://rpc.xlayer.tech','--port',String(PORT),'--silent'],{stdio:'ignore'});
try{
  for(let i=0;i<60;i++){if((await rpc('web3_clientVersion').catch(()=>({}))).result)break;await delay(1000);}
  await rpc('anvil_impersonateAccount',[OWNER]);await rpc('anvil_setBalance',[OWNER,'0x'+(10n**17n).toString(16)]);
  assert.equal(await probe('owner (holder) may send','0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710'),'success');
  await probe('unrelated address',OP);
  await rpc('eth_sendTransaction',[{from:OWNER,to:TAPESEND.processor,data:cast('calldata','approve(address,uint256)',OP,'43')}]);
  assert.equal(cast('call',TAPESEND.processor,'getApproved(uint256)(address)','43','--rpc-url',URL).toLowerCase(),OP.toLowerCase());
  await probe('ERC-721 approve(operator, 43)',OP);
  await rpc('eth_sendTransaction',[{from:OWNER,to:TAPESEND.processor,data:cast('calldata','setApprovalForAll(address,bool)',OP,'true')}]);
  await probe('ERC-721 setApprovalForAll(operator)',OP);
  await probe('circuit 43 container (ERC-6551 account) as caller',TAPESEND.container);
  for(const r of results.slice(1))assert.equal(r.result,'NotHolder()',r.label);
  const out={forkBlock:String(BigInt((await rpc('eth_blockNumber')).result)),conclusion:'Only ownerOf(43) may send. ERC-721 approvals and the container itself are refused with NotHolder().',results};
  writeFileSync('docs/tapesend-delegation-fork.json',JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify(out,null,2));
}finally{anvil.kill();}
