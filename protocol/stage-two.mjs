// d8 Stage 2 executor, reconciler and remaining-proposal generator.
//
//   node protocol/stage-two.mjs reconcile  [--record R] [--log L]
//   node protocol/stage-two.mjs preflight  [--record R] [--log L]
//   node protocol/stage-two.mjs regenerate [--record R] [--log L] [--out F]
//   node protocol/stage-two.mjs execute    [--record R] [--log L] [--account A] [--max-steps N]
//
// Mainnet execution is bound to docs/stage-two-approval.json: the approved
// commit must be an ancestor of HEAD, every reviewed file must be identical to
// that commit in the working copy, and the record's SHA-256 must match.
// NWETA_STAGE_RPC may point at a localhost Anvil fork for tests; only there are
// impersonated sends and fault injection available.
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import {appendFileSync,existsSync,readFileSync,writeFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import {flagshipPrimitives} from './flagship.mjs';
import {arithmeticBlocks,arithmeticWrappers,directSumRoot,localNand} from './hierarchical.mjs';
import {bytes,encodeInputs,evaluate,pack} from './netlist.mjs';
import {TapeRpc} from './rpc.mjs';

export const OWNER='0x13f0a2d6d9f5fe9bec60cedf53d2a020da3a3710';
export const CPU='0x57f319cf056f72f48cf1dbb670f2a3db007aa355';
export const TRANSISTORS='0x8e71fc45ff47e5a7ba1ad2960793ebadd2739d9e';
export const FACTORY='0x1f09daefa827f02cbb40967cc91b259763760761';
const ORACLE='0x420000000000000000000000000000000000000f';
const TAPED_OUT='0xc11215e417669c143c8a07aeb778034c0a0a85ebdf305d64a629b19a7a9ce031';
const IMPLEMENTATION_SLOT='0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';
const BEACON_SLOT='0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50';
const FEES={mint:100_000_000_000_000n,protocol:660_000_000_000_000n,tape:1_300_000_000_000_000n};
export const CONFIRMED={repeat:'38',brake:'39'};
// Every file whose behavior the owner reviews. Execution refuses if any differs from the approved commit.
export const BOUND_FILES=['protocol/stage-two.mjs','protocol/verify-stage-two.mjs','scripts/execute-stage-two.ps1',
  'protocol/hierarchical.mjs','protocol/flagship.mjs','protocol/netlist.mjs','protocol/rpc.mjs','protocol/catalog.mjs',
  'docs/release-freeze.json','docs/xlayer-stage-one.json','docs/stage-one-verification.json'];

export const lower=v=>v.toLowerCase();
const hex=v=>'0x'+BigInt(v).toString(16);
const word=v=>BigInt(v).toString(16).padStart(64,'0');
const sha=h=>createHash('sha256').update(bytes(h)).digest('hex');
const fileSha=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
const keccak=h=>execFileSync('cast',['keccak',h],{encoding:'utf8'}).trim();
const calldata=(sig,...a)=>execFileSync('cast',['calldata',sig,...a.map(String)],{encoding:'utf8'}).trim();

export function stageRpc(){
  const url=process.env.NWETA_STAGE_RPC||'https://rpc.xlayer.tech';
  return {url,rpc:new TapeRpc(url),local:/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)};
}
export function loadRecord(path){
  const text=readFileSync(path,'utf8');const record=JSON.parse(text);
  const sum=record.transactions.reduce((t,r)=>t+BigInt(r.maximumWei),0n);
  assert.equal(sum,BigInt(record.maximumWei),'Record maximum is inconsistent');
  assert.equal(lower(record.deployer),OWNER);
  return {record,path,sha256:fileSha(path)};
}

// Reference circuits rebuilt from actual IDs. The fixed circuits never depend on IDs.
export function referenceCircuits(ids){
  const prims=flagshipPrimitives(),blocks=arithmeticBlocks(8);
  const out={sumBlock:{...blocks.sumBlock,processor:CPU,id:ids.sumBlock??'0'},compare:{...prims.compare,processor:CPU,id:ids.compare??'0'},
    repeat:{...prims.repeat,processor:CPU,id:CONFIRMED.repeat},brake:{...prims.brake,processor:CPU,id:CONFIRMED.brake}};
  out.sum={...arithmeticWrappers(8,{sumBlock:out.sumBlock,compareBlock:{...blocks.compareBlock,processor:CPU,id:'0'}}).sum,processor:CPU,id:ids.sum??'0'};
  out.root={...directSumRoot(8,out),processor:CPU,id:ids.root??'0'};
  return out;
}
export const tapeData=c=>calldata('tapeout(bytes,uint32,uint32)',c.netlist,c.nIn,c.nOut);
const resolver=circuits=>{const m=new Map(Object.values(circuits).map(c=>[c.id,c]));return (p,id)=>lower(p)===CPU?m.get(id):undefined;};

export class Chain{
  constructor(rpc){this.rpc=rpc;}
  r(m,p){return this.rpc.rpc(m,p);}
  async call(to,data,at='latest'){return '0x'+await this.rpc.call(to,data,at);}
  async balanceOf(kind,at='latest'){return BigInt(await this.call(TRANSISTORS,'0x00fdd58e'+word(OWNER)+word(kind),at));}
  async ownerOf(id,at='latest'){return '0x'+(await this.call(CPU,'0x6352211e'+word(id),at)).slice(-40);}
  async counter(at='latest'){return BigInt(await this.call(CPU,calldata('nextId()'),at));}
  async nonce(tag){return BigInt(await this.r('eth_getTransactionCount',[OWNER,tag]));}
  async balance(at='latest'){return BigInt(await this.r('eth_getBalance',[OWNER,at]));}
  async code(a,at='latest'){return keccak(await this.r('eth_getCode',[a,at]));}
  async slotAddress(a,slot,at='latest'){return '0x'+(await this.r('eth_getStorageAt',[a,slot,at])).slice(-40);}
}

// Code hashes plus the live pointers: each beacon slot and beacon.implementation(),
// and the factory's ERC-1967 implementation slot, must equal the attested addresses.
export async function attest(chain,attestation,at='latest'){
  assert.equal(BigInt(await chain.r('eth_chainId')),196n,'Wrong chain');
  for(const a of attestation){
    assert.equal(await chain.code(a.target,at),a.deploymentHash,a.kind+' code changed');
    if(a.beacon){
      assert.equal(await chain.slotAddress(a.target,BEACON_SLOT,at),lower(a.beacon),a.kind+' beacon pointer changed');
      assert.equal(await chain.code(a.beacon,at),a.beaconHash,a.kind+' beacon code changed');
      assert.equal('0x'+(await chain.call(a.beacon,'0x5c60da1b',at)).slice(-40),lower(a.implementation),a.kind+' beacon implementation changed');
    }else assert.equal(await chain.slotAddress(a.target,IMPLEMENTATION_SLOT,at),lower(a.implementation),a.kind+' implementation binding changed');
    assert.equal(await chain.code(a.implementation,at),a.implementationHash,a.kind+' implementation code changed');
  }
  assert.equal(BigInt(await chain.call(FACTORY,calldata('isCPU(address)',CPU),at)),1n,'Processor not registered by factory');
  assert.equal('0x'+(await chain.call(CPU,calldata('transistors()'),at)).slice(-40),TRANSISTORS);
  assert.equal('0x'+(await chain.call(TRANSISTORS,calldata('circuits()'),at)).slice(-40),CPU);
  const fees=[BigInt(await chain.call(TRANSISTORS,calldata('mintPrice()'),at)),BigInt(await chain.call(TRANSISTORS,calldata('protocolFee()'),at)),
    BigInt(await chain.call(CPU,calldata('TAPEOUT_FEE()'),at))];
  assert.deepEqual(fees,[FEES.mint,FEES.protocol,FEES.tape],'TapeOut fees changed');
}

// Frozen artifacts: fixed netlists and the confirmed Stage 1 circuits.
export function checkFrozen(){
  const freeze=JSON.parse(readFileSync('docs/release-freeze.json','utf8'));
  const ref=referenceCircuits({sumBlock:'40',sum:'41',compare:'42',root:'43'});
  for(const key of ['sumBlock','compare','repeat','brake'])assert.equal(sha(ref[key].netlist),freeze.netlists[key].netlistSha256,key+' differs from freeze');
  for(const key of Object.keys(freeze.netlists)){
    const c=ref[key];assert.deepEqual([c.nIn,c.nOut,c.nState,c.gateCount],freeze.netlists[key].shape,key+' shape');
    assert.equal(localNand(c),freeze.netlists[key].localNand,key+' local NAND');
  }
  assert.deepEqual(ref.root.refs,freeze.architecture.rootRefs);
  return freeze;
}

const pinsOf=(c,v)=>pack(Array.from({length:c.nIn},(_,b)=>Number((v>>BigInt(b))&1n)));
const randomInput=c=>BigInt('0x'+randomBytes(Math.ceil(c.nIn/8)+1).toString('hex'))&((1n<<BigInt(c.nIn))-1n);
// On-chain evaluation compared against the REF-resolving local reference.
export async function checkVectors(rpc,c,circuits,at,count=24){
  const resolve=resolver(circuits);let n=0;
  const states=c.nState?['0x00','0x01']:['0x'];
  const inputs=[0n,(1n<<BigInt(c.nIn))-1n,...Array.from({length:count},()=>randomInput(c))];
  for(const v of inputs)for(const s of states){
    const input=pinsOf(c,v);
    assert.deepEqual(await rpc.run(CPU,c.id,c,input,s,at),evaluate(c,input,s,resolve),c.id+' vector');n++;
  }
  if(c.refs&&c.nState){ // Root: frozen arithmetic edges and every brake transition.
    const base={used:1,amount:1,allowance:5,delegated:1,now:1,starts:0,ends:2,seen:0,cleared:0,violation:0,reset:0};
    for(const [v,prior,output,state] of [[{used:90,amount:10,allowance:100},'0x00','0x03','0x00'],[{used:90,amount:11,allowance:100},'0x00','0x02','0x00'],
      [{used:0xffffffff,amount:1,allowance:0xffffffff},'0x00','0x02','0x00'],[{used:0,amount:0xffffffff,allowance:0xffffffff},'0x00','0x03','0x00'],
      [{seen:1},'0x00','0x02','0x00'],[{violation:1},'0x00','0x00','0x01'],[{},'0x01','0x00','0x01'],[{reset:1},'0x01','0x03','0x00']]){
      assert.deepEqual(await rpc.run(CPU,c.id,c,encodeInputs(c.fields,{...base,...v}),prior,at),{output,state},'root semantic vector');n++;
    }
  }
  return n;
}
export async function checkCircuit(chain,c,circuits,at){
  assert.equal(lower(await chain.ownerOf(c.id,at)),OWNER,'Circuit '+c.id+' not owned by deployer');
  const meta=await chain.rpc.metadata(CPU,c.id,at);
  for(const k of Object.keys(meta))assert.equal(meta[k],c[k],'Circuit '+c.id+' '+k);
  return {id:c.id,dimensions:[c.nIn,c.nOut,c.nState,c.gateCount],netlistKeccak256:keccak(c.netlist),vectors:await checkVectors(chain.rpc,c,circuits,at)};
}

// ---- Journal: one JSON object per line ----
export function readJournal(path){
  if(!existsSync(path))return [];
  return readFileSync(path,'utf8').split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line));
}
const journal=(path,event)=>appendFileSync(path,JSON.stringify({t:new Date().toISOString(),...event})+'\n');

async function findByNonce(chain,nonce,fromBlock){
  const latest=BigInt(await chain.r('eth_blockNumber'));
  for(let b=BigInt(fromBlock);b<=latest&&b<BigInt(fromBlock)+5000n;b++){
    const block=await chain.r('eth_getBlockByNumber',[hex(b),true]);
    const tx=block?.transactions.find(t=>lower(t.from)===OWNER&&BigInt(t.nonce)===nonce);
    if(tx)return tx.hash;
  }
  return null;
}

// Expected holdings before each row: 6 reserved, +297 after the mint, minus each registration's local NAND.
export function inventoryBefore(record,index){
  let nand=6n;
  for(let i=0;i<index;i++){const r=record.transactions[i];nand+=r.circuit?-BigInt(r.localNand):297n;}
  return nand;
}

// Verifies a mined transaction against its row; returns the confirmed circuit ID if any.
export async function postcheck(chain,record,index,hash,ids){
  const row=record.transactions[index],u=row.unsignedTransaction;
  const tx=await chain.r('eth_getTransactionByHash',[hash]);
  const receipt=await chain.r('eth_getTransactionReceipt',[hash]);
  assert.ok(tx&&receipt,'Missing transaction or receipt '+hash);
  assert.equal(receipt.status,'0x1','Transaction reverted '+hash);
  assert.equal(lower(tx.from),OWNER);
  assert.equal(lower(tx.to),lower(u.to),'to differs for '+hash);
  assert.equal(lower(tx.input),lower(u.data),'calldata differs for '+hash);
  for(const k of ['value','nonce','gas','maxFeePerGas','maxPriorityFeePerGas'])
    assert.equal(BigInt(tx[k]),BigInt(u[k==='gas'?'gas':k]),k+' differs for '+hash);
  assert.equal(BigInt(tx.chainId),196n);
  const price=BigInt(receipt.effectiveGasPrice);
  assert.ok(price<=BigInt(u.maxFeePerGas),'Effective gas price above cap');
  const l1=BigInt(receipt.l1Fee??0);
  assert.equal(l1,0n,'Nonzero L1 fee');
  const cost=BigInt(tx.value)+BigInt(receipt.gasUsed)*price+l1;
  assert.ok(cost<=BigInt(row.maximumWei),'Row cost exceeds its maximum');
  const at=receipt.blockNumber;
  const result={label:row.label,nonce:Number(BigInt(u.nonce)),hash,block:Number(BigInt(at)),gasUsed:String(BigInt(receipt.gasUsed)),
    effectiveGasPriceWei:String(price),l1FeeWei:String(l1),valueWei:String(BigInt(tx.value)),costWei:String(cost)};
  if(row.circuit){
    const events=receipt.logs.filter(l=>lower(l.address)===CPU&&l.topics[0]===TAPED_OUT);
    assert.equal(events.length,1,'Expected one TapedOut event');
    result.circuitId=BigInt(events[0].topics[1]).toString();
    result.circuit=row.circuit;
    if(result.circuitId!==row.predictedMainnetId){result.mismatch=true;return result;}
    const circuits=referenceCircuits({...ids,[row.circuit]:result.circuitId});
    result.check=await checkCircuit(chain,circuits[row.circuit],circuits,at);
  }
  const expected=inventoryBefore(record,index+1);
  assert.equal(await chain.balanceOf(0,at),expected,'NAND holdings after '+row.label);
  assert.equal(await chain.balanceOf(1,at),0n,'LATCH holdings after '+row.label);
  return result;
}

// Determines the true status of every row from the chain, using the journal only as hints.
export async function reconcile(chain,{record},log){
  const events=readJournal(log);
  const live=await chain.nonce('latest'),pending=await chain.nonce('pending');
  assert.equal(pending,live,'A transaction is pending in the mempool; wait and reconcile again');
  const ids={},rows=[];
  for(const [index,row] of record.transactions.entries()){
    const n=BigInt(row.unsignedTransaction.nonce);
    if(n>=live){rows.push({index,label:row.label,status:'open'});continue;}
    const mine=events.filter(e=>e.nonce===Number(n));
    let hash=mine.findLast(e=>e.hash)?.hash;
    if(!hash){
      const intent=mine.findLast(e=>e.event==='intent');
      assert.ok(intent,'Nonce '+n+' was consumed without any journal entry; manual review required');
      hash=await findByNonce(chain,n,intent.block);
      assert.ok(hash,'Nonce '+n+' consumed but its transaction was not found; manual review required');
    }
    const result=await postcheck(chain,record,index,hash,ids);
    if(result.circuitId)ids[row.circuit]=result.circuitId;
    rows.push({index,status:result.mismatch?'confirmed-unexpected-id':'confirmed',...result});
  }
  const open=rows.filter(r=>r.status==='open').map(r=>r.index);
  const mismatched=rows.some(r=>r.status==='confirmed-unexpected-id');
  return {liveNonce:String(live),ids,rows,next:open[0]??null,mismatched};
}

// Preflight for one open row against live state.
export async function preflight(chain,{record},index,ids){
  const row=record.transactions[index],u=row.unsignedTransaction;
  assert.equal(await chain.nonce('latest'),BigInt(u.nonce),'Confirmed nonce differs');
  assert.equal(await chain.nonce('pending'),BigInt(u.nonce),'Pending nonce differs');
  await attest(chain,record.attestation);
  checkFrozen();
  const stageOne=referenceCircuits({});
  for(const key of ['repeat','brake'])await checkCircuit(chain,stageOne[key],stageOne,'latest');
  assert.equal(await chain.balanceOf(0),inventoryBefore(record,index),'NAND holdings differ from plan');
  assert.equal(await chain.balanceOf(1),0n,'LATCH holdings differ');
  const firstOpenRegistration=record.transactions.slice(index).find(r=>r.circuit);
  if(firstOpenRegistration)assert.equal(await chain.counter()+1n,BigInt(firstOpenRegistration.predictedMainnetId),
    'Processor counter no longer predicts ID '+firstOpenRegistration.predictedMainnetId+'; stop, reconcile and regenerate');
  if(row.circuit){
    for(const [key,id] of Object.entries(row.receiptDependent??{}))assert.equal(ids[key]??CONFIRMED[key],id,'Dependency '+key+' differs from confirmed receipts');
    const circuits=referenceCircuits({...ids,[row.circuit]:row.predictedMainnetId});
    assert.equal(lower(u.data),lower(tapeData(circuits[row.circuit])),'Calldata differs from the reference built from confirmed IDs');
    for(const key of row.circuit==='sum'?['sumBlock']:row.circuit==='root'?['sumBlock','compare']:[])
      await checkCircuit(chain,circuits[key],circuits,'latest');
  }else assert.equal(lower(u.data),lower(calldata('mint(uint256,uint256)',0,297)));
  const gas=BigInt(u.gas);
  const l1=BigInt(await chain.call(ORACLE,calldata('getL1FeeUpperBound(uint256)',(u.data.length-2)/2+256)));
  const op=BigInt(await chain.call(ORACLE,calldata('getOperatorFee(uint256)',gas)));
  assert.equal(l1+op,0n,'L1 or operator fee is nonzero');
  // EIP-1559: inclusion needs base fee + priority <= cap; the priority cap is 1 wei.
  const head=await chain.r('eth_getBlockByNumber',['latest',false]);
  assert.ok(BigInt(head.baseFeePerGas)+BigInt(u.maxPriorityFeePerGas)<=BigInt(u.maxFeePerGas),'Base fee exceeds the approved cap');
  const remaining=record.transactions.slice(index).reduce((t,r)=>t+BigInt(r.maximumWei),0n);
  assert.ok(await chain.balance()>=remaining,'Balance below the remaining approved maximum');
  const estimate=BigInt(await chain.r('eth_estimateGas',[{from:OWNER,to:u.to,data:u.data,value:u.value}]));
  assert.ok(estimate<=gas,'Estimate '+estimate+' exceeds gas limit '+gas);
  return {estimate:String(estimate),remainingMaximumWei:String(remaining)};
}

// Remaining proposal from actual confirmed IDs. Gas limits and fee caps are
// inherited, so the aggregate ceiling cannot rise. Requires renewed approval.
export async function regenerate(chain,loaded,state){
  const {record}=loaded;
  assert.ok(state.next!==null,'Nothing remains to regenerate');
  let next=await chain.counter()+1n;
  const ids={...state.ids};
  // Confirmed rows keep their exact signed data and record their actual IDs.
  const transactions=record.transactions.map((row,index)=>{
    if(index<state.next)return row.circuit?{...row,predictedMainnetId:state.rows[index].circuitId,confirmedHash:state.rows[index].hash}:{...row,confirmedHash:state.rows[index].hash};
    if(!row.circuit)return {...row};
    const id=String(next++);ids[row.circuit]=id;
    const c=referenceCircuits(ids);
    const dep=row.circuit==='sum'?{sumBlock:ids.sumBlock}:row.circuit==='root'?{brake:'39',sumBlock:ids.sumBlock,compare:ids.compare,repeat:'38'}:null;
    return {...row,predictedMainnetId:id,receiptDependent:dep,unsignedTransaction:{...row.unsignedTransaction,data:tapeData(c[row.circuit])},
      netlistKeccak256:keccak(c[row.circuit].netlist),netlistSha256:sha(c[row.circuit].netlist)};
  });
  const open=transactions.slice(state.next);
  return {...record,stage:'d8 Stage 2 remainder',authorization:'requires renewed owner approval',parentRecord:{path:loaded.path,sha256:loaded.sha256},
    regeneratedAtBlock:Number(BigInt(await chain.r('eth_blockNumber'))),confirmedIds:state.ids,firstOpenIndex:state.next,
    transactions,maximumWei:record.maximumWei,remainingMaximumWei:String(open.reduce((t,r)=>t+BigInt(r.maximumWei),0n))};
}

function git(...a){return execFileSync('git',a,{encoding:'utf8'}).trim();}
export function checkApproval(recordPath,approvalPath='docs/stage-two-approval.json'){
  assert.ok(existsSync(approvalPath),'No owner approval file; mainnet execution is not authorized');
  const approval=JSON.parse(readFileSync(approvalPath,'utf8'));
  assert.match(approval.commit??'',/^[0-9a-f]{40}$/,'Approval must name a full commit');
  execFileSync('git',['merge-base','--is-ancestor',approval.commit,'HEAD']);
  assert.equal(approval.record,recordPath,'Approval names a different record');
  for(const f of [...BOUND_FILES,recordPath]){
    assert.equal(spawnSync('git',['cat-file','-e',approval.commit+':'+f]).status,0,f+' differs from the approved commit (absent there)');
    assert.equal(spawnSync('git',['diff','--quiet',approval.commit,'--',f]).status,0,f+' differs from the approved commit');
    assert.equal(git('status','--porcelain','--',f),'',f+' has uncommitted changes');
  }
  const approvedRecord=execFileSync('git',['show',approval.commit+':'+recordPath]);
  assert.equal(createHash('sha256').update(approvedRecord).digest('hex'),approval.recordSha256,'Record hash differs from approval');
  const record=JSON.parse(approvedRecord.toString());
  assert.ok(BigInt(record.maximumWei)<=BigInt(approval.maximumWei),'Record maximum exceeds the approved ceiling');
  return approval;
}

async function waitReceipt(chain,hash,local){
  for(let i=0;i<120;i++){
    const r=await chain.r('eth_getTransactionReceipt',[hash]);
    if(r){
      if(local){await chain.r('evm_mine');await chain.r('evm_mine');}
      while(BigInt(await chain.r('eth_blockNumber'))<BigInt(r.blockNumber)+2n)await delay(1000);
      return r;
    }
    if(local&&i===2)await chain.r('evm_mine');
    await delay(local?250:2000);
  }
  return null;
}

async function sign(chain,u,{local,account}){
  if(local)return chain.r('eth_sendTransaction',[{from:OWNER,to:u.to,data:u.data,value:u.value,nonce:u.nonce,gas:u.gas,
    maxFeePerGas:u.maxFeePerGas,maxPriorityFeePerGas:u.maxPriorityFeePerGas}]);
  const out=spawnSync('cast',['send',u.to,u.data,'--account',account,'--from',OWNER,'--chain','196','--rpc-url',chain.rpc.url,
    '--nonce',String(BigInt(u.nonce)),'--value',String(BigInt(u.value)),'--gas-limit',String(BigInt(u.gas)),
    '--gas-price',String(BigInt(u.maxFeePerGas)),'--priority-gas-price',String(BigInt(u.maxPriorityFeePerGas)),'--async'],
    {stdio:['inherit','pipe','inherit'],encoding:'utf8'});
  const found=[...new Set(String(out.stdout??'').match(/0x[0-9a-fA-F]{64}/g)??[])];
  if(found.length!==1)return {unknown:true,status:out.status,output:out.stdout};
  return found[0];
}

export async function execute(chain,loaded,log,{local,account,maxSteps=Infinity}){
  for(let step=0;step<maxSteps;step++){
    const state=await reconcile(chain,loaded,log);
    if(state.mismatched){
      journal(log,{event:'stop',reason:'unexpected circuit ID',ids:state.ids});
      throw Error('A registration received an unexpected ID. Regenerate the remaining proposal and obtain renewed approval.');
    }
    if(state.next===null)return {done:true,state};
    const index=state.next,row=loaded.record.transactions[index],u=row.unsignedTransaction;
    const pre=await preflight(chain,loaded,index,state.ids);
    console.error(`[${index+1}/${loaded.record.transactions.length}] ${row.label} nonce ${BigInt(u.nonce)} value ${BigInt(u.value)} wei gas limit ${BigInt(u.gas)} (estimate ${pre.estimate})`);
    journal(log,{event:'intent',nonce:Number(BigInt(u.nonce)),label:row.label,record:loaded.path,recordSha256:loaded.sha256,
      block:Number(BigInt(await chain.r('eth_blockNumber')))});
    const hash=await sign(chain,u,{local,account});
    if(local&&process.env.NWETA_TEST_DROP_RESPONSE===row.label)throw Error('TEST: response dropped after broadcast');
    if(typeof hash!=='string'){journal(log,{event:'unknown',nonce:Number(BigInt(u.nonce)),label:row.label,reason:'no single hash in signer output'});
      throw Error('Signer output had no single hash. Reconcile before anything else; never resubmit blindly.');}
    journal(log,{event:'submitted',nonce:Number(BigInt(u.nonce)),label:row.label,hash});
    console.error('Submitted '+hash);
    const receipt=await waitReceipt(chain,hash,local);
    if(!receipt){journal(log,{event:'unknown',nonce:Number(BigInt(u.nonce)),label:row.label,hash,reason:'receipt timeout'});
      throw Error('Receipt not available for '+hash+'. Reconcile; never resubmit.');}
    const result=await postcheck(chain,loaded.record,index,hash,state.ids);
    journal(log,{event:result.mismatch?'unexpected-id':'confirmed',nonce:result.nonce,label:row.label,hash,result});
    if(result.mismatch)throw Error(`Circuit ID ${result.circuitId} differs from predicted ${row.predictedMainnetId}. Stop: regenerate the remainder and obtain renewed approval.`);
    console.error('Confirmed in block '+result.block+(result.circuitId?' as circuit '+result.circuitId:''));
  }
  return {done:false,state:await reconcile(chain,loaded,log)};
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const [command,...rest]=process.argv.slice(2);
  const opt=k=>{const i=rest.indexOf('--'+k);return i<0?undefined:rest[i+1];};
  const recordPath=opt('record')??'docs/xlayer-stage-two.json';
  const log=opt('log')??'docs/stage-two-submissions.log';
  const {rpc,local}=stageRpc();
  const chain=new Chain(rpc);
  const loaded=loadRecord(recordPath);
  const print=v=>console.log(JSON.stringify(v,(k,x)=>typeof x==='bigint'?String(x):x,2));
  if(command==='reconcile')print(await reconcile(chain,loaded,log));
  else if(command==='preflight'){const s=await reconcile(chain,loaded,log);assert.ok(s.next!==null,'Nothing open');print({index:s.next,...await preflight(chain,loaded,s.next,s.ids)});}
  else if(command==='regenerate'){const s=await reconcile(chain,loaded,log);const out=await regenerate(chain,loaded,s);
    const file=opt('out')??'docs/xlayer-stage-two-remaining.json';writeFileSync(file,JSON.stringify(out,null,2)+'\n');print({written:file,maximumWei:out.maximumWei,ids:out.transactions.map(t=>t.predictedMainnetId??null)});}
  else if(command==='execute'){
    if(!local)checkApproval(recordPath);
    else if(opt('account'))throw Error('Keystore signing is mainnet-only');
    print(await execute(chain,loaded,log,{local,account:opt('account')??'nweta-xlayer-mainnet',maxSteps:Number(opt('max-steps')??Infinity)}));
  }else throw Error('Usage: node protocol/stage-two.mjs reconcile|preflight|regenerate|execute [--record R] [--log L]');
}
