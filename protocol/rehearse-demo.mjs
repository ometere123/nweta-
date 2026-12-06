// Full Stage 3 + minimal financial demonstration rehearsal on an isolated localhost Anvil fork.
// Nothing is signed on mainnet: the fork impersonates every participant.
// Usage: anvil --fork-url https://rpc.xlayer.tech --fork-block-number <block> --port <port>
//        node protocol/rehearse-demo.mjs <port> <block> [agent approver payout]
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {Chain,CPU,FACTORY,OWNER,checkFrozen,referenceCircuits} from './stage-two.mjs';
import {TapeRpc} from './rpc.mjs';

const [port,blockText,agentIn,approverIn,payoutIn]=process.argv.slice(2);
if(!/^\d{4,5}$/.test(port??'')||!/^\d+$/.test(blockText??''))throw Error('Usage: node protocol/rehearse-demo.mjs <port> <block> [agent approver payout]');
const url='http://127.0.0.1:'+port;
const fork=new Chain(new TapeRpc(url));
const hex=v=>'0x'+BigInt(v).toString(16);
const cast=(...a)=>execFileSync('cast',a.map(String),{encoding:'utf8'}).trim();
const call=(to,sig,...a)=>cast('call',to,sig,...a,'--rpc-url',url);
const usdc='0xB6CEceAB302E2E4948951eE7843FC24E92933061';
const maxFee=50_000_000n,priorityFee=1n;
// Distinct fork-only stand-ins unless the owner's real public addresses are supplied.
const AGENT=agentIn??'0x000000000000000000000000000000000000A9e7',APPROVER=approverIn??'0x000000000000000000000000000000000000A99f',PAYOUT=payoutIn??'0x000000000000000000000000000000000000Pa01'.replace('Pa01','9a01');
for(const a of [AGENT,APPROVER,PAYOUT])assert.match(a,/^0x[0-9a-fA-F]{40}$/);
assert.equal(new Set([OWNER,AGENT,APPROVER,PAYOUT].map(a=>a.toLowerCase())).size,4,'Owner, agent, approver and payout must be distinct');

assert.match(await fork.r('web3_clientVersion'),/^anvil\//i);
const stageTwo=JSON.parse(readFileSync('docs/stage-two-verification.json','utf8'));
const freeze=checkFrozen();
const circuits=referenceCircuits({...stageTwo.circuitIds});
assert.equal(BigInt(await fork.r('eth_getTransactionCount',[OWNER,'latest'])),10n,'Fork deployer nonce must be 10');
const contracts=fileURLToPath(new URL('../contracts/',import.meta.url));
const code=name=>{const b=execFileSync('forge',['inspect',name,'bytecode'],{cwd:contracts,encoding:'utf8'}).trim();
  assert.equal(createHash('sha256').update(b.slice(2)).digest('hex'),freeze.contracts[name].creationSha256,name+' differs from freeze');return b;};
const header=await fork.r('eth_getBlockByNumber',['latest',false]);
const baseFee=BigInt(header.baseFeePerGas);

const steps=[];
async function send(actor,role,label,to,data,expectStatus='0x1'){
  await fork.r('anvil_impersonateAccount',[actor]);
  if(actor!==OWNER)await fork.r('anvil_setBalance',[actor,hex(10n**18n)]);
  const request={from:actor,...(to?{to}:{}),data,maxFeePerGas:hex(maxFee),maxPriorityFeePerGas:hex(priorityFee)};
  const estimate=BigInt(await fork.r('eth_estimateGas',[request]));
  const gas=(estimate*120n+99n)/100n;
  const hash=await fork.r('eth_sendTransaction',[{...request,gas:hex(gas)}]);
  let receipt;for(let i=0;i<40&&!receipt;i++){receipt=await fork.r('eth_getTransactionReceipt',[hash]);if(!receipt){if(i===2)await fork.r('evm_mine');await delay(200);}}
  assert.equal(receipt?.status,expectStatus,label);
  const row={step:steps.length+1,role,actor,label,hash,gasLimit:String(gas),gasUsed:String(BigInt(receipt.gasUsed)),
    maximumWei:String(gas*maxFee),expectedWei:String(BigInt(receipt.gasUsed)*(baseFee+priorityFee)),
    blockNumber:Number(BigInt(receipt.blockNumber)),blockHash:receipt.blockHash,contractAddress:receipt.contractAddress??undefined,
    logs:receipt.logs.map(l=>({address:l.address,topics:l.topics,data:l.data,logIndex:Number(BigInt(l.logIndex)),transactionHash:l.transactionHash,blockNumber:Number(BigInt(l.blockNumber)),blockHash:l.blockHash}))};
  steps.push(row);return row;
}

const snapshot=await fork.r('evm_snapshot');
let result,keep=false;
try{
  // ---- Deployment: six descriptors at nonces 10-15, account at 16 ----
  const descriptorCode=code('PolicyCircuit'),accountCode=code('NwetaPolicyAccount');
  const order=['sumBlock','sum','compare','repeat','brake','root'];const address={};
  order.forEach((k,i)=>address[k]=cast('compute-address',OWNER,'--nonce',String(10+i)).match(/0x[0-9a-fA-F]{40}/)[0]);
  for(const k of order){const c=circuits[k];const children=(c.refs??[]).map(x=>address[x]);
    const args=[FACTORY,CPU,c.id,cast('keccak',c.netlist),'['+[c.nIn,c.nOut,c.nState,c.gateCount]+']','['+children+']'];
    const r=await send(OWNER,'owner','Deploy descriptor '+k+' (circuit '+c.id+')',null,descriptorCode+cast('abi-encode','f(address,address,uint256,bytes32,uint32[4],address[])',...args).slice(2));
    assert.equal(r.contractAddress.toLowerCase(),address[k].toLowerCase());}
  const now=Number(BigInt((await fork.r('eth_getBlockByNumber',['latest',false])).timestamp));
  const T=cast('keccak','nweta-demo-agent-task-v1');
  const terms=[1000000,200000,100000,100000,300000,now-60,now+3*86400];
  const shared=[address.sum,address.sum,address.compare,'0x'+'00'.repeat(20),address.root];
  const accountSig='f(address,address,address,address,(uint32,uint32,uint32,uint32,uint32,uint32,uint32),bytes32,address,address[5])';
  const dep=await send(OWNER,'owner','Deploy NwetaPolicyAccount',null,accountCode+cast('abi-encode',accountSig,OWNER,AGENT,APPROVER,usdc,'('+terms+')',T,PAYOUT,'['+shared+']').slice(2));
  const A=dep.contractAddress;
  assert.equal(call(A,'modularSum()(bool)'),'true');
  const termsHash=call(A,'terms()(bytes32)');

  // ---- External funding (outside the deployer's gas; a USDC holder sends 0.50 to the owner on the fork) ----
  let holder;const topic=cast('keccak','Transfer(address,address,uint256)');
  for(let end=BigInt(blockText),i=0;!holder&&i<60;i++,end-=100n){
    const logs=await fork.r('eth_getLogs',[{address:usdc,topics:[topic],fromBlock:hex(end-99n),toBlock:hex(end)}]);
    for(const l of logs.reverse()){const h='0x'+l.topics[2].slice(26);if(BigInt(call(usdc,'balanceOf(address)(uint256)',h).split(' ')[0])>=500000n){holder=h;break;}}}
  assert.ok(holder,'No USDC holder found in recent blocks');
  await fork.r('anvil_impersonateAccount',[holder]);await fork.r('anvil_setBalance',[holder,hex(10n**18n)]);
  const fh=await fork.r('eth_sendTransaction',[{from:holder,to:usdc,data:cast('calldata','transfer(address,uint256)',OWNER,500000)}]);await fork.r('evm_mine');
  assert.equal((await fork.r('eth_getTransactionReceipt',[fh])).status,'0x1');

  const bal=a=>BigInt(call(usdc,'balanceOf(address)(uint256)',a).split(' ')[0]);
  const intent=async(actor,recipient,amount,task)=>{const n=call(A,(actor===AGENT?'agentNonce()':'nonce()')+'(uint64)');const ts=Number(BigInt((await fork.r('eth_getBlockByNumber',['latest',false])).timestamp));return '('+[recipient,amount,n,ts+3600,task]+')';};
  const exec=async(actor,role,label,recipient,amount,task,paid)=>{const p=await intent(actor,recipient,amount,task);
    const r=await send(actor,role,label,A,cast('calldata','execute((address,uint32,uint64,uint64,bytes32))',p));
    const ev=r.logs.find(l=>l.topics[0]===cast('keccak','PaymentDecision(bytes32,address,address,uint32,bool)'));
    r.paid=BigInt('0x'+ev.data.slice(66,130))===1n;r.amount=amount;r.proofs=r.logs.filter(l=>l.topics[0]===cast('keccak','DecisionProof(bytes32,address,bytes,bytes,bytes,bytes)')).length;
    assert.equal(r.paid,paid,label);return {r,p};};
  const Z='0x'+'00'.repeat(32);

  await send(OWNER,'owner','Fund the account with 0.50 USDC',usdc,cast('calldata','transfer(address,uint256)',A,500000));
  if(process.env.NWETA_KEEP_BEFORE_ACCEPT){keep=true;console.log(JSON.stringify({kept:'deployed and funded, agent has not accepted',account:A,agent:AGENT,terms:termsHash}));process.exit(0);}
  await send(AGENT,'agent','Agent accepts the exact terms',A,cast('calldata','accept(bytes32)',termsHash));
  await exec(OWNER,'owner','Human payment 0.02',PAYOUT,20000,Z,true);
  await exec(AGENT,'agent','Agent payment 0.03',PAYOUT,30000,T,true);
  await exec(AGENT,'agent','x402 purchase 0.01 (same taskScope)',PAYOUT,10000,T,true);
  await exec(AGENT,'agent','Repeat of the 0.03 payment within an hour',PAYOUT,30000,T,false);
  assert.equal(call(A,'agentBrakeState()(bytes)'),'0x00','Repeat must not latch the brake');
  await exec(OWNER,'owner','0.15 without approval',PAYOUT,150000,Z,false);
  assert.equal(call(A,'brakeState()(bytes)'),'0x00','Approval refusal must not latch');
  const p15=await intent(OWNER,PAYOUT,150000,Z);
  await send(APPROVER,'approver','Approver approves the exact 0.15 intent',A,cast('calldata','approve((address,uint32,uint64,uint64,bytes32),address)',p15,OWNER));
  { const r=await send(OWNER,'owner','Approved payment 0.15',A,cast('calldata','execute((address,uint32,uint64,uint64,bytes32))',p15));
    const ev=r.logs.find(l=>l.topics[0]===cast('keccak','PaymentDecision(bytes32,address,address,uint32,bool)'));r.paid=BigInt('0x'+ev.data.slice(66,130))===1n;assert.equal(r.paid,true);r.amount=150000; }
  await exec(OWNER,'owner','Over-cap 0.21',PAYOUT,210000,Z,false);
  assert.equal(call(A,'brakeState()(bytes)'),'0x01','Over-cap must latch the owner brake');
  await exec(OWNER,'owner','0.01 while the brake is latched',PAYOUT,10000,Z,false);
  await send(OWNER,'owner','Owner resets the brake',A,cast('calldata','resetBrake()'));
  await exec(OWNER,'owner','Post-reset payment 0.01',PAYOUT,10000,Z,true);
  await send(AGENT,'agent','Agent revokes its authority',A,cast('calldata','revoke()'));
  const after=await intent(AGENT,PAYOUT,10000,T);
  let reverted=false;try{await fork.r('eth_call',[{from:AGENT,to:A,data:cast('calldata','execute((address,uint32,uint64,uint64,bytes32))',after)},'latest']);}catch{reverted=true;}
  assert.ok(reverted,'Revoked agent must revert');
  assert.equal(bal(PAYOUT),220000n,'Exactly 0.22 USDC paid');assert.equal(bal(A),280000n);

  const byRole={};for(const s of steps){const r=byRole[s.role]??={transactions:0,gasUsed:0n,expectedWei:0n,maximumWei:0n};r.transactions++;r.gasUsed+=BigInt(s.gasUsed);r.expectedWei+=BigInt(s.expectedWei);r.maximumWei+=BigInt(s.maximumWei);}
  result={kind:'fork rehearsal (not mainnet evidence)',forkBlock:Number(blockText),baseFeeWei:String(baseFee),maxFeePerGasWei:String(maxFee),
    roles:{owner:OWNER,agent:AGENT,approver:APPROVER,payout:PAYOUT,standIns:!agentIn},account:A,descriptors:address,taskScope:T,terms:{budget:1000000,cap:200000,reserve:100000,approvalThreshold:100000,allowance:300000,starts:terms[5],ends:terms[6]},
    totals:{paidMicroUsdc:'220000',accountRemainingMicroUsdc:'280000',revokedAgentExecute:'reverts (eth_call; not broadcast)'},
    gasByRole:Object.fromEntries(Object.entries(byRole).map(([k,v])=>[k,{transactions:v.transactions,gasUsed:String(v.gasUsed),expectedWei:String(v.expectedWei),maximumWei:String(v.maximumWei)}])),
    steps:steps.map(s=>({...s,logs:undefined,logCount:s.logs.length}))};
  writeFileSync('docs/fork-demo-logs.json',JSON.stringify({account:A,descriptors:address,owner:OWNER,agent:AGENT,approver:APPROVER,steps:steps.map(s=>({step:s.step,label:s.label,hash:s.hash,blockNumber:s.blockNumber,blockHash:s.blockHash,logs:s.logs}))},null,1));
}finally{assert.equal(await fork.r('evm_revert',[snapshot]),true);}
writeFileSync('docs/fork-demo-rehearsal.json',JSON.stringify(result,null,2));
console.log(JSON.stringify({gasByRole:result.gasByRole,totals:result.totals,steps:result.steps.map(s=>`${s.step} ${s.role} ${s.label}: gas ${s.gasUsed}${s.paid===undefined?'':s.paid?' PAID':' refused'}`)},null,1));
