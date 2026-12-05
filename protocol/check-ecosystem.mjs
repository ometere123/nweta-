// Read-only X Layer implementation checks. This tool never prepares a send.
import {TapeRpc} from './rpc.mjs';

const slot='0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';
const proxies={
  siteRegistry:['0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6','0xa85c4143d1d4a77f54b8e4ecc9e6d1418afea45f'],
  domainBinding:['0x68809Fd2fb343aA57D0aeB7f33Defe477c9666f9','0x5ebf29b80789e548907c707530c3c7607c4347df'],
  tapeSend:['0xe61A9C7213a6Aa616C246a2B569e555B417b25ee','0xdcc57797089ebd9f26e686379a4323f353a3f9c6'],
};
const urls=process.argv.slice(2);
const clients=(urls.length?urls:['https://rpc.xlayer.tech','https://xlayer.drpc.org']).map(url=>new TapeRpc(url));
if(clients.length<2||new Set(clients.map(({url})=>new URL(url).hostname)).size!==clients.length)
  throw Error('Use endpoints operated by independent providers');
const heads=await Promise.all(clients.map(client=>client.pin().then(BigInt)));
const block='0x'+(heads.reduce((lowest,head)=>head<lowest?head:lowest)-2n).toString(16);
const reports=await Promise.all(clients.map(async client=>{
  const header=await client.rpc('eth_getBlockByNumber',[block,false]);
  if(!header?.hash)throw Error('Pinned block unavailable');
  const implementations=Object.fromEntries(await Promise.all(Object.entries(proxies).map(async ([name,[proxy,expected]])=>{
    const value=await client.rpc('eth_getStorageAt',[proxy,slot,block]);
    if(!/^0x[0-9a-f]{64}$/i.test(value))throw Error('Invalid implementation slot');
    const observed='0x'+value.slice(-40).toLowerCase();
    if(await client.rpc('eth_getCode',[observed,block])==='0x')throw Error('Implementation code unavailable');
    return [name,{proxy,observed,expected,match:observed===expected}];
  })));
  const after=await client.rpc('eth_getBlockByNumber',[block,false]);
  if(after?.hash!==header.hash)throw Error('Pinned block changed during checks');
  return {blockHash:header.hash,implementations};
}));
if(reports.some(report=>JSON.stringify(report)!==JSON.stringify(reports[0])))throw Error('Independent RPC reports disagree');
console.log(JSON.stringify({chainId:196,block:Number(BigInt(block)),...reports[0]},null,2));
if(Object.values(reports[0].implementations).some(item=>!item.match))process.exitCode=2;
