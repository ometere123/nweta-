import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {hex} from './netlist.mjs';
import {TapeRpc} from './rpc.mjs';
const SITE='0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6';
const [container,mode='plan',file='deweb/index.html']=process.argv.slice(2);
if(!/^0x[0-9a-fA-F]{40}$/.test(container||''))throw Error('Verified opened container address required');
const data=readFileSync(file),hash='0x'+createHash('sha256').update(data).digest('hex');
const chunk=Number(process.env.NWETA_DEWEB_CHUNK_BYTES??24000);
if(!Number.isInteger(chunk)||chunk<1||chunk>24000)throw Error('Invalid SiteRegistry chunk size');
const parts=Array.from({length:Math.ceil(data.length/chunk)},(_,i)=>hex(data.subarray(i*chunk,(i+1)*chunk)));
if(!parts.length||parts.length>350)throw Error('Site chunk bounds');
if(mode==='plan'){
 const tx=[{target:SITE,signature:'putFile(address,string,string,bytes32,bytes)',args:[container,'/index.html','text/html',hash,parts[0]],valueWei:'0'},...parts.slice(1).map((p,i)=>({target:SITE,signature:'appendChunk(address,string,uint256,bytes)',args:[container,'/index.html',i+1,p],valueWei:'0'})),{target:SITE,signature:'setFallback(address,string)',args:[container,'/index.html'],valueWei:'0'}];
 console.log(JSON.stringify({chainId:196,hash,size:data.length,transactions:tx,warning:'Unsigned plan only. Verify current SiteRegistry ABI/implementation, canonical path, opened container ownership and operator rights on a fork before signing.'},null,2));
}else if(mode==='verify'){
 // cast is used for verified ABI encoding/decoding; no send or key use.
 const {execFileSync}=await import('node:child_process');
 const rpc=process.env.RPC_URL||'https://rpc.xlayer.tech';
 const block=await new TapeRpc(rpc).pin();
 const read=(signature,...args)=>execFileSync('cast',['call',SITE,signature,container,...args,'--rpc-url',rpc,'--block',BigInt(block).toString()],{encoding:'utf8',maxBuffer:4*1024*1024}).trim();
 const result=read('fileInfo(address,string)(uint32,string,bytes32,uint40,uint256)','/index.html').split('\n');
 if(BigInt(result[0].split(' ')[0])!==BigInt(data.length)||result[2].trim().toLowerCase()!==hash)throw Error('Declared size or hash differs');
 const actual=[];
 for(let i=0;i<data.length;i+=chunk){const x=read('readRange(address,string,uint256,uint256)(bytes)','/index.html',String(i),String(Math.min(chunk,data.length-i)));if(!/^0x(?:[0-9a-fA-F]{2})*$/.test(x))throw Error('Invalid bytes');actual.push(Buffer.from(x.slice(2),'hex'));}
 if(!Buffer.concat(actual).equals(data))throw Error('On-chain content mismatch');
 console.log(JSON.stringify({verified:true,block,container,hash,size:data.length},null,2));
}else throw Error('Mode must be plan or verify');
