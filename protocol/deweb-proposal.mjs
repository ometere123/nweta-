// Regenerate docs/deweb-proposal.json from the fork rehearsal and the live deployer balance. Read-only; signs nothing.
import {readFileSync,writeFileSync} from 'node:fs';
const RPC=process.env.RPC_URL??'https://rpc.xlayer.tech',OWNER='0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710';
const r=JSON.parse(readFileSync('docs/deweb-final-rehearsal.json','utf8'));
const months=Number(process.env.NWETA_DEWEB_MONTHS??'12'),APPROVED=80585163350000000n;
const call=async(m,p)=>(await (await fetch(RPC,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:m,params:p})})).json()).result;
const balance=BigInt(await call('eth_getBalance',[OWNER,'latest'])),nonce=Number(BigInt(await call('eth_getTransactionCount',[OWNER,'latest'])));
const tx=r.rows.map((x,i)=>({n:i+1,target:x.target,signature:x.signature,valueWei:x.valueWei,rehearsedGasUsed:x.gasUsed,gasLimit:x.gasLimit,maxFeePerGasWei:x.maxFeePerGasWei,
  l1UpperBoundWei:x.l1UpperBoundWei,operatorFeeWei:x.operatorFeeWei,maximumWei:x.maximumWei,unsignedCalldataSha256:'see rehearsal row '+i}));
const sum=k=>tx.reduce((a,t)=>a+BigInt(t[k]),0n),gas=tx.reduce((a,t)=>a+BigInt(t.maximumWei)-BigInt(t.valueWei),0n),upload=tx.slice(1,5).reduce((a,t)=>a+BigInt(t.maximumWei),0n);
const total=sum('maximumWei');if(total>APPROVED)throw Error('Revised maximum exceeds the approved 0.08058516335 OKB');
const p={kind:'DeWEB publication proposal (revised: corrected artifact, 12-month binding)',status:'awaiting owner approval; do not fund, sign or publish',chainId:196,
  artifact:{path:'deweb/index.html',builder:'node protocol/build-web.mjs',size:r.size,sha256:r.sha256,chunkBytes:12000,chunks:Math.ceil(r.size/12000)},
  circuitId:43,processor:'0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355',circuitOwner:OWNER,container:r.container,name:r.name,bindMonths:months,
  binding:{monthSeconds:2592000,termSeconds:months*2592000,monthlyFeeWei:'0',valueWei:'0',maxAheadSeconds:311040000,renewal:'bind(name, container, months) with value monthlyFee() x months before expiry; fee set by the DomainBinding owner'},
  contracts:{containerOpener:'0x536adD8F30f03b69f6fbF29d425A816A0dC50106',siteRegistry:'0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6',domainBinding:'0x68809Fd2fb343aA57D0aeB7f33Defe477c9666f9'},
  rehearsal:{evidence:'docs/deweb-final-rehearsal.json',forkBlock:Number(BigInt(r.forkHead)),readbackVerified:r.verified.verified},transactions:tx,
  totals:{containerFeeWei:'80000000000000000',uploadGasMaximumWei:String(upload),gasMaximumWei:String(gas),recurringWei:'0',maximumTotalWei:String(total),approvedCeilingWei:String(APPROVED)},
  owner:{balanceWei:String(balance),nonce,additionalFundingRequiredWei:String(total>balance?total-balance:0n)}};
writeFileSync('docs/deweb-proposal.json',JSON.stringify(p,null,2)+'\n');console.log(JSON.stringify(p.totals),JSON.stringify(p.owner));
