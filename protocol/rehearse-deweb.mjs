// Publish and verify a single flagship container on a dedicated localhost fork.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {TapeRpc} from './rpc.mjs';

const [port,id]=process.argv.slice(2);
if(!/^\d{4,5}$/.test(port??'')||!/^\d+$/.test(id??''))throw Error('Provide local Anvil port and fork circuit ID');
const url='http://127.0.0.1:'+port;
const rpc=new TapeRpc(url);
const cpu='0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355';
// NWETA_DEWEB_OWNER rehearses with the real circuit owner (impersonated on the fork only).
const owner=process.env.NWETA_DEWEB_OWNER??'0x000000000000000000000000000000000000dEaD';
const opener='0x536adD8F30f03b69f6fbF29d425A816A0dC50106';
const factory='0x1f09DAeFA827f02CBb40967cc91b259763760761';
const site='0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6';
const binding='0x68809Fd2fb343aA57D0aeB7f33Defe477c9666f9';
const oracle='0x420000000000000000000000000000000000000F';
const cast=(...args)=>execFileSync('cast',args.map(String),{encoding:'utf8',maxBuffer:4*1024*1024}).trim();
const call=(...args)=>cast('call',...args,'--rpc-url',url);
const num=value=>BigInt(value.split(/\s/)[0]);
assert.match(await rpc.rpc('web3_clientVersion'),/^anvil\//i);
const forkHead=await rpc.pin();
assert.equal(call(cpu,'ownerOf(uint256)(address)',id).toLowerCase(),owner.toLowerCase());
assert.equal(call(factory,'cpuAt(uint256)(address)',272).toLowerCase(),cpu.toLowerCase());
assert.equal((await rpc.metadata(cpu,id,forkHead)).nOut,2);
const container=call(opener,'accountOf(address,uint256)(address)',cpu,id);
const name=id+'.2.272.tape';
const plan=JSON.parse(execFileSync(process.execPath,['protocol/deweb.mjs',container,'plan'],{
  encoding:'utf8',env:{...process.env,NWETA_DEWEB_CHUNK_BYTES:'12000'},
}));
const snapshot=await rpc.rpc('evm_snapshot');
const rows=[];
async function send(target,signature,args,value){
  const unsignedCalldata=cast('calldata',signature,...args);
  const tx={from:owner,to:target,data:unsignedCalldata,value:'0x'+value.toString(16)};
  const estimate=BigInt(await rpc.rpc('eth_estimateGas',[tx]));
  const gasLimit=(estimate*120n+99n)/100n;
  const maxFee=50_000_000n;
  const l1=num(call(oracle,'getL1FeeUpperBound(uint256)(uint256)',(unsignedCalldata.length-2)/2+256));
  const operator=num(call(oracle,'getOperatorFee(uint256)(uint256)',gasLimit));
  const hash=await rpc.rpc('eth_sendTransaction',[{...tx,gas:'0x'+gasLimit.toString(16)}]);
  let receipt=null;
  for(let i=0;i<60&&!receipt;i++){receipt=await rpc.rpc('eth_getTransactionReceipt',[hash]);if(!receipt)await new Promise(r=>setTimeout(r,500));}
  assert.equal(receipt?.status,'0x1');
  rows.push({target,signature,unsignedCalldata,sender:owner,valueWei:String(value),gasUsed:String(BigInt(receipt.gasUsed)),
    estimatedGas:String(estimate),gasLimit:String(gasLimit),maxFeePerGasWei:String(maxFee),
    l1UpperBoundWei:String(l1),operatorFeeWei:String(operator),maximumWei:String(value+gasLimit*maxFee+l1+operator),hash});
}
try{
  await rpc.rpc('anvil_impersonateAccount',[owner]);
  const actual=BigInt(await rpc.rpc('eth_getBalance',[owner,'latest']));
  await rpc.rpc('anvil_setBalance',[owner,'0x'+(actual+10n**18n).toString(16)]); // fork-only top-up inside the snapshot
  assert.equal(call(opener,'isOpened(address,uint256)(bool)',cpu,id),'false');
  const openFee=80_000_000_000_000_000n;
  // The exact fee must still pass estimation. No automatic payment escalation.
  await send(opener,'open(address,uint256)',[cpu,id],openFee);
  assert.equal(call(opener,'isOpened(address,uint256)(bool)',cpu,id),'true');
  assert.equal(call(site,'isOpenedContainer(address)(bool)',container),'true');
  const token=call(container,'token()(uint256,address,uint256)').split(/\r?\n/);
  assert.equal(num(token[0]),196n);
  assert.equal(token[1].trim().toLowerCase(),cpu.toLowerCase());
  assert.equal(num(token[2]),BigInt(id));
  for(const tx of plan.transactions)await send(tx.target,tx.signature,tx.args,BigInt(tx.valueWei));
  const monthlyFee=num(call(binding,'monthlyFee()(uint256)'));
  if(call(binding,'isLive(string,address)(bool)',name,container)!=='true')
    {const months=BigInt(process.env.NWETA_DEWEB_MONTHS??'1');assert.ok(months>=1n&&months*2592000n<=num(call(binding,'MAX_AHEAD()(uint256)')));await send(binding,'bind(string,address,uint256)',[name,container,months],monthlyFee*months);}
  assert.equal(call(binding,'isLive(string,address)(bool)',name,container),'true');
  assert.equal(JSON.parse(call(site,'fallbackPath(address)(string)',container)),'/index.html');
  const verified=JSON.parse(execFileSync(process.execPath,['protocol/deweb.mjs',container,'verify'],{
    encoding:'utf8',env:{...process.env,RPC_URL:url,NWETA_DEWEB_CHUNK_BYTES:'12000'},
  }));
  assert.equal(verified.hash,plan.hash);
  console.log(JSON.stringify({forkHead,circuitId:id,container,name,size:plan.size,sha256:plan.hash,verified,
    maxWei:String(rows.reduce((sum,row)=>sum+BigInt(row.maximumWei),0n)),rows}));
}finally{
  assert.equal(await rpc.rpc('evm_revert',[snapshot]),true);
}
