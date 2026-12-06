// d8 Stage 3 executor, reconciler, verifier and account-row generator.
//
//   node protocol/stage-three.mjs reconcile [--record R] [--log L]
//   node protocol/stage-three.mjs preflight [--record R] [--log L]
//   node protocol/stage-three.mjs execute   [--record R] [--log L] [--account KEYSTORE] [--max-steps N]
//   node protocol/stage-three.mjs verify    [--record R] [--log L] [--out F]
//   node protocol/stage-three.mjs account   --agent A --approver B --payout C --task-text T
//        --budget U --cap U --reserve U --threshold U --allowance U --starts UNIX --ends UNIX [--out F]
//
// Six PolicyCircuit creations at CREATE-predicted addresses (nonces 10-15), then the
// NwetaPolicyAccount. Mainnet execution requires docs/stage-three-approval.json naming an
// exact commit and record hash (same binding as Stage 2). The account row stays a refused
// template until `account` regenerates it from owner-supplied roles and terms; that output
// needs its own approval. NWETA_STAGE_RPC may point at a localhost Anvil fork for tests.
// Nothing here holds a key: mainnet signing is cast's keystore prompt, typed by the owner.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import {appendFileSync,existsSync,readFileSync,writeFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {Chain,CPU,FACTORY,OWNER,attest,checkCircuit,checkFrozen,lower,readJournal,referenceCircuits,stageRpc} from './stage-two.mjs';
import {inspectAgreement} from './agreement.mjs';

export const USDC='0xb6ceceab302e2e4948951ee7843fc24e92933061';
const ORACLE='0x420000000000000000000000000000000000000f';
const VERIFY='0xfc735e99';
const ORDER=['sumBlock','sum','compare','repeat','brake','root'];
export const BOUND_FILES=['protocol/stage-three.mjs','protocol/stage-two.mjs','protocol/agreement.mjs','scripts/execute-stage-three.ps1',
  'protocol/hierarchical.mjs','protocol/flagship.mjs','protocol/netlist.mjs','protocol/rpc.mjs','protocol/catalog.mjs',
  'docs/release-freeze.json','docs/xlayer-stage-one.json','docs/stage-two-verification.json','contracts/src/PolicyCircuit.sol','contracts/src/NwetaPolicyAccount.sol'];
const ACCOUNT_SIG='f(address,address,address,address,(uint32,uint32,uint32,uint32,uint32,uint32,uint32),bytes32,address,address[5])';
const DESCRIPTOR_SIG='f(address,address,uint256,bytes32,uint32[4],address[])';

const hex=v=>'0x'+BigInt(v).toString(16);
const cast=(...a)=>execFileSync('cast',a.map(String),{encoding:'utf8'}).trim();
const fileSha=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
const journal=(path,event)=>appendFileSync(path,JSON.stringify({t:new Date().toISOString(),...event})+'\n');
const IDS={sumBlock:'40',sum:'41',compare:'42',root:'43',repeat:'38',brake:'39'};

let codeCache;
// Creation bytecode from the frozen sources, checked against docs/release-freeze.json.
export function frozenCode(){
  if(codeCache)return codeCache;
  const freeze=checkFrozen(),dir=fileURLToPath(new URL('../contracts/',import.meta.url));
  const get=name=>{const b=execFileSync('forge',['inspect',name,'bytecode'],{cwd:dir,encoding:'utf8'}).trim();
    assert.equal(createHash('sha256').update(b.slice(2)).digest('hex'),freeze.contracts[name].creationSha256,name+' bytecode differs from freeze');return b;};
  return codeCache={descriptor:get('PolicyCircuit'),account:get('NwetaPolicyAccount')};
}
export const predicted=nonce=>cast('compute-address',OWNER,'--nonce',String(nonce)).match(/0x[0-9a-fA-F]{40}/)[0];

// Exact calldata for each row, rebuilt from frozen bytecode, confirmed IDs and predicted addresses.
export function expectedData(record,row){
  const code=frozenCode(),first=BigInt(record.firstNonce),addr=Object.fromEntries(ORDER.map((k,i)=>[k,predicted(first+BigInt(i))]));
  if(row.kind==='descriptor'){
    const c=referenceCircuits(IDS)[row.circuit];
    const args=[FACTORY,CPU,c.id,cast('keccak',c.netlist),'['+[c.nIn,c.nOut,c.nState,c.gateCount]+']','['+(c.refs??[]).map(k=>addr[k])+']'];
    return code.descriptor+cast('abi-encode',DESCRIPTOR_SIG,...args).slice(2);
  }
  const a=row.roles,t=row.terms;
  assert.ok(a&&t,'Account row is a template: owner-supplied roles and terms are required');
  return code.account+cast('abi-encode',ACCOUNT_SIG,OWNER,a.agent,a.approver,USDC,termsTuple(t),a.taskScope,a.payout,'['+sharedDescriptors(record)+']').slice(2);
}
const TERM_KEYS=['budget','cap','reserve','approvalThreshold','allowance','starts','ends'];
const termsTuple=t=>'('+TERM_KEYS.map(k=>t[k])+')';
// [budget, reserve, quorum, brake, composite] = [sum, sum, compare, none, root]
export function sharedDescriptors(record){
  const first=BigInt(record.firstNonce),addr=Object.fromEntries(ORDER.map((k,i)=>[k,predicted(first+BigInt(i))]));
  return [addr.sum,addr.sum,addr.compare,'0x'+'00'.repeat(20),addr.root];
}
// Independent recomputation of the constructor's terms hash:
// keccak256(abi.encode(chainid, this, owner, agent, approver, token, config, task, recipient, circuits))
export function termsHash(account,row,shared){
  const a=row.roles;
  return cast('keccak',cast('abi-encode','f(uint256,address,address,address,address,address,(uint32,uint32,uint32,uint32,uint32,uint32,uint32),bytes32,address,address[5])',
    196,account,OWNER,a.agent,a.approver,USDC,termsTuple(row.terms),a.taskScope,a.payout,'['+shared+']'));
}

export function loadRecord(path){
  const record=JSON.parse(readFileSync(path,'utf8'));
  assert.equal(lower(record.deployer),OWNER);
  assert.equal(record.chainId,196);
  const sum=record.transactions.reduce((t,r)=>t+BigInt(r.maximumWei),0n);
  assert.equal(sum,BigInt(record.maximumWei),'Record maximum is inconsistent');
  record.transactions.forEach((r,i)=>assert.equal(BigInt(r.nonce),BigInt(record.firstNonce)+BigInt(i),'Nonces must be contiguous'));
  return {record,path,sha256:fileSha(path)};
}

async function findByNonce(chain,nonce,fromBlock){
  const latest=BigInt(await chain.r('eth_blockNumber'));
  for(let b=BigInt(fromBlock);b<=latest&&b<BigInt(fromBlock)+5000n;b++){
    const block=await chain.r('eth_getBlockByNumber',[hex(b),true]);
    const tx=block?.transactions.find(t=>lower(t.from)===OWNER&&BigInt(t.nonce)===nonce);
    if(tx)return tx.hash;
  }
  return null;
}

// Verifies a mined creation against its row.
export async function postcheck(chain,record,index,hash){
  const row=record.transactions[index],u=row.unsignedTransaction;
  const tx=await chain.r('eth_getTransactionByHash',[hash]),receipt=await chain.r('eth_getTransactionReceipt',[hash]);
  assert.ok(tx&&receipt,'Missing transaction or receipt '+hash);
  assert.equal(receipt.status,'0x1','Transaction reverted '+hash);
  const canonical=await chain.r('eth_getBlockByNumber',[receipt.blockNumber,false]);
  assert.equal(canonical?.hash,receipt.blockHash,'Receipt block is not canonical (reorg?) for '+hash);
  assert.equal(lower(tx.from),OWNER);
  assert.equal(tx.to,null,'Expected a contract creation');
  assert.equal(lower(tx.input),lower(u.data),'Creation data differs for '+hash);
  for(const k of ['value','nonce','gas','maxFeePerGas','maxPriorityFeePerGas'])assert.equal(BigInt(tx[k]),BigInt(u[k]),k+' differs for '+hash);
  assert.equal(BigInt(tx.chainId),196n);
  const price=BigInt(receipt.effectiveGasPrice),l1=BigInt(receipt.l1Fee??0);
  assert.ok(price<=BigInt(u.maxFeePerGas),'Effective gas price above cap');
  assert.equal(l1,0n,'Nonzero L1 fee');
  const cost=BigInt(receipt.gasUsed)*price+l1;
  assert.ok(cost<=BigInt(row.maximumWei),'Row cost exceeds its maximum');
  assert.equal(lower(receipt.contractAddress),lower(row.predictedAddress??predicted(BigInt(u.nonce))),'Deployed address differs from prediction');
  const at=receipt.blockNumber,address=receipt.contractAddress;
  assert.notEqual(await chain.r('eth_getCode',[address,at]),'0x','No code at '+address);
  const result={label:row.label,nonce:Number(BigInt(u.nonce)),hash,block:Number(BigInt(at)),address,gasUsed:String(BigInt(receipt.gasUsed)),
    effectiveGasPriceWei:String(price),l1FeeWei:String(l1),costWei:String(cost)};
  if(row.kind==='descriptor'){
    await chain.call(address,VERIFY,at); // attestation, metadata, netlist hash and REF closure, or revert
    result.verified=true;
  }else{
    assert.equal((await chain.call(address,cast('calldata','modularSum()'),at)).slice(-1),'1','Account did not bind the d8 graph');
    const s=await inspectAgreement(address,{rpcUrl:chain.rpc.url}); // immutable roles and terms
    assert.equal(lower(s.owner),OWNER);
    assert.equal(lower(s.asset),USDC,'Account asset is not X Layer USDC');
    for(const [k,v] of [['agent',row.roles.agent],['approver',row.roles.approver],['agentRecipient',row.roles.payout],['taskScope',row.roles.taskScope]])
      assert.equal(lower(s[k]),lower(v),'Account '+k+' differs');
    for(const k of Object.keys(row.terms))assert.equal(String(s.config[k]),String(row.terms[k]),'Account term '+k+' differs');
    assert.equal(s.accepted,false);assert.equal(s.revoked,false);
    // Descriptor bindings, in constructor order [budget, reserve, quorum, brake, composite].
    const shared=sharedDescriptors(record);
    for(const [i,view] of ['budgetCircuit','reserveCircuit','quorumCircuit','brakeCircuit','compositeCircuit'].entries())
      assert.equal(lower('0x'+(await chain.call(address,cast('calldata',view+'()'),at)).slice(-40)),lower(shared[i]),'Account '+view+' binding differs');
    const expectedTerms=termsHash(address,row,shared);
    assert.equal(s.terms,expectedTerms,'Terms hash differs from the independently computed value');
    result.account={terms:s.terms,expectedTerms,agent:s.agent,approver:s.approver,payout:s.agentRecipient,asset:s.asset,descriptors:shared};
  }
  return result;
}

// True status of every row from the chain; the journal is only a hint for finding hashes.
export async function reconcile(chain,{record},log){
  const events=readJournal(log);
  const live=await chain.nonce('latest'),pending=await chain.nonce('pending');
  assert.equal(pending,live,'A transaction is pending in the mempool; wait and reconcile again');
  assert.ok(live>=BigInt(record.firstNonce),'Deployer nonce is below the record');
  const rows=[];
  for(const [index,row] of record.transactions.entries()){
    const n=BigInt(row.nonce);
    const mine=events.filter(e=>e.nonce===Number(n));
    if(n>=live){
      // An intent, submission or unknown outcome after the last explicit resolution blocks the run,
      // even though the nonce is unchanged: a missing receipt does not prove nothing was broadcast.
      const lastResolved=mine.findLastIndex(e=>e.event==='resolved');
      const unresolved=mine.slice(lastResolved+1).filter(e=>['intent','submitted','unknown'].includes(e.event));
      if(unresolved.length)throw Error(`Nonce ${n} has an unresolved ${unresolved.at(-1).event} in the journal. Check the mempool and explorer, then run: node protocol/stage-three.mjs resolve --nonce ${n} --reason "<what you checked>"`);
      rows.push({index,label:row.label,status:row.unsignedTransaction?'open':'template'});continue;
    }
    let hash=mine.findLast(e=>e.hash)?.hash;
    if(!hash){
      const intent=mine.findLast(e=>e.event==='intent');
      assert.ok(intent,'Nonce '+n+' was consumed without any journal entry; manual review required');
      hash=await findByNonce(chain,n,intent.block);
      assert.ok(hash,'Nonce '+n+' consumed but its transaction was not found; manual review required');
    }
    rows.push({index,status:'confirmed',...await postcheck(chain,record,index,hash)});
  }
  const next=rows.find(r=>r.status!=='confirmed');
  return {liveNonce:String(live),rows,next:next?.index??null,nextIsTemplate:next?.status==='template'};
}

export async function preflight(chain,loaded,index){
  const {record}=loaded,row=record.transactions[index],u=row.unsignedTransaction;
  assert.ok(u,'Row '+index+' is a template: regenerate it with owner-supplied roles and obtain approval');
  assert.equal(await chain.nonce('latest'),BigInt(u.nonce),'Confirmed nonce differs');
  assert.equal(await chain.nonce('pending'),BigInt(u.nonce),'Pending nonce differs');
  assert.equal(u.to,null);assert.equal(BigInt(u.value),0n);assert.equal(u.chainId,196);
  assert.equal(lower(predicted(BigInt(u.nonce))),lower(row.predictedAddress??predicted(BigInt(u.nonce))),'Predicted address differs');
  await attest(chain,JSON.parse(readFileSync('docs/xlayer-stage-one.json','utf8')).attestation);
  const circuits=referenceCircuits(IDS);
  if(row.kind==='descriptor')for(const k of [row.circuit,...(circuits[row.circuit].refs??[])])await checkCircuit(chain,circuits[k],circuits,'latest');
  assert.equal(lower(u.data),lower(expectedData(record,row)),'Creation data differs from the frozen reference');
  // Dependencies: every earlier row is deployed at its prediction and verifies.
  for(const prior of record.transactions.slice(0,index)){
    const a=prior.predictedAddress??predicted(BigInt(prior.nonce));
    assert.notEqual(await chain.r('eth_getCode',[a,'latest']),'0x','Dependency '+prior.label+' is not deployed');
    if(prior.kind==='descriptor')await chain.call(a,VERIFY);
  }
  const gas=BigInt(u.gas);
  const l1=BigInt(await chain.call(ORACLE,cast('calldata','getL1FeeUpperBound(uint256)',(u.data.length-2)/2+256)));
  const op=BigInt(await chain.call(ORACLE,cast('calldata','getOperatorFee(uint256)',gas)));
  assert.equal(l1+op,0n,'L1 or operator fee is nonzero');
  const head=await chain.r('eth_getBlockByNumber',['latest',false]);
  assert.ok(BigInt(head.baseFeePerGas)+BigInt(u.maxPriorityFeePerGas)<=BigInt(u.maxFeePerGas),'Base fee exceeds the approved cap');
  assert.ok(gas*BigInt(u.maxFeePerGas)<=BigInt(row.maximumWei),'Gas ceiling exceeds the row maximum');
  const remaining=record.transactions.slice(index).filter(r=>r.unsignedTransaction).reduce((t,r)=>t+BigInt(r.maximumWei),0n);
  assert.ok(await chain.balance()>=remaining,'Balance below the remaining approved maximum');
  const estimate=BigInt(await chain.r('eth_estimateGas',[{from:OWNER,data:u.data,value:'0x0'}]));
  assert.ok(estimate<=gas,'Estimate '+estimate+' exceeds gas limit '+gas);
  return {estimate:String(estimate),remainingMaximumWei:String(remaining)};
}

function git(...a){return execFileSync('git',a,{encoding:'utf8'}).trim();}
export function checkApproval(recordPath,approvalPath='docs/stage-three-approval.json'){
  assert.ok(existsSync(approvalPath),'No owner approval file; mainnet execution is not authorized');
  const approval=JSON.parse(readFileSync(approvalPath,'utf8'));
  assert.match(approval.commit??'',/^[0-9a-f]{40}$/,'Approval must name a full commit');
  execFileSync('git',['merge-base','--is-ancestor',approval.commit,'HEAD']);
  assert.equal(approval.record,recordPath,'Approval names a different record');
  for(const f of [...BOUND_FILES,recordPath]){
    assert.equal(spawnSync('git',['cat-file','-e',approval.commit+':'+f]).status,0,f+' is absent from the approved commit');
    assert.equal(spawnSync('git',['diff','--quiet',approval.commit,'--',f]).status,0,f+' differs from the approved commit');
    assert.equal(git('status','--porcelain','--',f),'',f+' has uncommitted changes');
  }
  const approved=execFileSync('git',['show',approval.commit+':'+recordPath]);
  assert.equal(createHash('sha256').update(approved).digest('hex'),approval.recordSha256,'Record hash differs from approval');
  const approvedRecord=JSON.parse(approved.toString());
  assert.ok(BigInt(approvedRecord.maximumWei)<=BigInt(approval.maximumWei),'Record maximum exceeds the approved ceiling');
  // Exact transaction count and execution order.
  assert.equal(approval.transactionCount,approvedRecord.transactions.length,'Approved transaction count differs');
  assert.deepEqual(approval.order,approvedRecord.transactions.map(t=>t.label),'Approved execution order differs');
  assert.equal(approval.firstNonce,String(approvedRecord.firstNonce),'Approved first nonce differs');
  return approval;
}

async function waitReceipt(chain,hash,local){
  for(let i=0;i<120;i++){
    const r=await chain.r('eth_getTransactionReceipt',[hash]);
    if(r){if(local){await chain.r('evm_mine');await chain.r('evm_mine');}
      while(BigInt(await chain.r('eth_blockNumber'))<BigInt(r.blockNumber)+2n)await delay(1000);return r;}
    if(local&&i===2)await chain.r('evm_mine');
    await delay(local?250:2000);
  }
  return null;
}
// Minimal RLP for EIP-1559 envelopes.
const bytesOf=h=>{const s=String(h).replace(/^0x/,'');return Buffer.from(s.length%2?'0'+s:s,'hex');};
const intBytes=v=>{const n=BigInt(v);return n===0n?Buffer.alloc(0):bytesOf(n.toString(16));};
function rlp(item){
  if(Array.isArray(item)){const body=Buffer.concat(item.map(rlp));return Buffer.concat([rlpLength(body.length,0xc0),body]);}
  if(item.length===1&&item[0]<0x80)return item;
  return Buffer.concat([rlpLength(item.length,0x80),item]);
}
function rlpLength(n,offset){if(n<56)return Buffer.from([offset+n]);const b=intBytes(n);return Buffer.concat([Buffer.from([offset+55+b.length]),b]);}

/**
 * Contract creation whose bytecode is too long for a Windows command line (32,767 characters).
 * cast signs only the 32-byte EIP-1559 signing hash, with its own keystore prompt; cast verifies the
 * signature recovers to the expected sender; this process assembles the exact raw transaction and
 * broadcasts it once. signerArgs selects the keystore (the deployer account by default).
 */
export async function signCreateByDigest(chain,u,{signerArgs,from=OWNER}){
  assert.ok(!u.to,'Digest signing is only for contract creation');
  const {keccak256}=await import('./wallet.mjs');
  const fields=[intBytes(196),intBytes(u.nonce),intBytes(u.maxPriorityFeePerGas),intBytes(u.maxFeePerGas),intBytes(u.gas),
    Buffer.alloc(0),intBytes(u.value??0),bytesOf(u.data),[]];
  const hex=b=>'0x'+Buffer.from(b).toString('hex');
  const digest=hex(keccak256(Buffer.concat([Buffer.from([2]),rlp(fields)])));
  const signed=spawnSync('cast',['wallet','sign','--no-hash',...signerArgs,digest],{stdio:['inherit','pipe','inherit'],encoding:'utf8'});
  const sig=String(signed.stdout??'').match(/0x[0-9a-fA-F]{130}/)?.[0];
  if(signed.status!==0||!sig)return {unknown:false,refused:'cast did not return a signature; nothing was broadcast'};
  const verified=spawnSync('cast',['wallet','verify','--no-hash','--address',from,digest,sig],{encoding:'utf8'});
  if(verified.status!==0)return {unknown:false,refused:'signature does not recover to '+from+'; nothing was broadcast'};
  const r=bytesOf(sig.slice(2,66)),s=bytesOf(sig.slice(66,130)),v=parseInt(sig.slice(130,132),16);
  const yParity=v>=27?v-27:v;
  assert.ok(yParity===0||yParity===1,'Unexpected signature recovery id');
  const strip=b=>{let i=0;while(i<b.length-1&&b[i]===0)i++;return b.subarray(i);};
  const rawBytes=Buffer.concat([Buffer.from([2]),rlp([...fields,intBytes(yParity),strip(r),strip(s)])]);
  const raw=hex(rawBytes),hash=hex(keccak256(rawBytes));
  try{await chain.r('eth_sendRawTransaction',[raw]);}
  catch(e){const seen=await chain.r('eth_getTransactionByHash',[hash]).catch(()=>null);if(!seen)return {unknown:true,hash,reason:e.message};}
  return hash;
}

async function sign(chain,u,{local,account}){
  if(!local&&!u.to&&u.data.length>30000)return signCreateByDigest(chain,u,{signerArgs:['--account',account]});
  if(local)return chain.r('eth_sendTransaction',[{from:OWNER,data:u.data,value:u.value,nonce:u.nonce,gas:u.gas,maxFeePerGas:u.maxFeePerGas,maxPriorityFeePerGas:u.maxPriorityFeePerGas}]);
  // cast's --create takes trailing constructor arguments, so every option must come before it.
  const out=spawnSync('cast',['send','--account',account,'--from',OWNER,'--chain','196','--rpc-url',chain.rpc.url,
    '--nonce',String(BigInt(u.nonce)),'--gas-limit',String(BigInt(u.gas)),'--gas-price',String(BigInt(u.maxFeePerGas)),
    '--priority-gas-price',String(BigInt(u.maxPriorityFeePerGas)),'--async','--create',u.data],{stdio:['inherit','pipe','inherit'],encoding:'utf8'});
  const found=[...new Set(String(out.stdout??'').match(/0x[0-9a-fA-F]{64}/g)??[])];
  return found.length===1?found[0]:{unknown:true,status:out.status};
}

export async function execute(chain,loaded,log,{local,account,maxSteps=Infinity}){
  for(let step=0;step<maxSteps;step++){
    const state=await reconcile(chain,loaded,log);
    if(state.next===null)return {done:true,state};
    if(state.nextIsTemplate)return {done:false,stoppedAt:'account template: owner roles and a separate approval are required',state};
    const index=state.next,row=loaded.record.transactions[index],u=row.unsignedTransaction;
    const pre=await preflight(chain,loaded,index);
    console.error(`[${index+1}/${loaded.record.transactions.length}] ${row.label} nonce ${BigInt(u.nonce)} gas limit ${BigInt(u.gas)} (estimate ${pre.estimate})`);
    journal(log,{event:'intent',nonce:Number(BigInt(u.nonce)),label:row.label,record:loaded.path,recordSha256:loaded.sha256,block:Number(BigInt(await chain.r('eth_blockNumber')))});
    const hash=await sign(chain,u,{local,account});
    if(local&&process.env.NWETA_TEST_DROP_RESPONSE===row.label)throw Error('TEST: response dropped after broadcast');
    if(typeof hash!=='string'){journal(log,{event:'unknown',nonce:Number(BigInt(u.nonce)),label:row.label,reason:'no single hash in signer output'});
      throw Error('Signer output had no single hash. Reconcile before anything else; never resubmit blindly.');}
    journal(log,{event:'submitted',nonce:Number(BigInt(u.nonce)),label:row.label,hash});
    const receipt=await waitReceipt(chain,hash,local);
    if(!receipt){journal(log,{event:'unknown',nonce:Number(BigInt(u.nonce)),label:row.label,hash,reason:'receipt timeout'});
      throw Error('Receipt not available for '+hash+'. Reconcile; never resubmit.');}
    const result=await postcheck(chain,loaded.record,index,hash);
    journal(log,{event:'confirmed',nonce:result.nonce,label:row.label,hash,result});
    console.error('Confirmed '+result.address+' in block '+result.block);
  }
  return {done:false,state:await reconcile(chain,loaded,log)};
}

// Regenerates the account row from owner-supplied roles and terms (unsigned; needs approval).
export function accountRow(loaded,o){
  const {record}=loaded,index=record.transactions.findIndex(r=>r.kind==='account'),row=record.transactions[index];
  assert.equal(row?.kind,'account','Record has no account row');
  return {...validateAccountInputs(o),row,index};
}
// Rejects zero or malformed addresses, colliding roles, empty task, zero limits where prohibited,
// uint32 overflow and invalid validity windows.
export function validateAccountInputs(o,now=Math.floor(Date.now()/1000)){
  const zero=/^0x0{40}$/i;
  const addr=k=>{assert.match(o[k]??'',/^0x[0-9a-fA-F]{40}$/,'--'+k+' must be an address');assert.ok(!zero.test(o[k]),'--'+k+' must not be the zero address');return o[k];};
  assert.ok(typeof o['task-text']==='string'&&o['task-text'].trim().length>0&&o['task-text'].length<=500,'--task-text is required (at most 500 characters)');
  const roles={agent:addr('agent'),approver:addr('approver'),payout:addr('payout'),taskScope:cast('keccak',o['task-text'])};
  assert.equal(new Set([OWNER,roles.agent,roles.approver].map(lower)).size,3,'Owner, agent and approver must be distinct');
  assert.ok(![OWNER,USDC].includes(lower(roles.payout)),'Payout must not be the owner or the USDC contract');
  const terms={};
  for(const [k,f] of [['budget','budget'],['cap','cap'],['reserve','reserve'],['approvalThreshold','threshold'],['allowance','allowance'],['starts','starts'],['ends','ends']]){
    assert.match(o[f]??'',/^(0|[1-9]\d{0,9})$/,'--'+f+' must be an unsigned integer');
    assert.ok(BigInt(o[f])<2n**32n,'--'+f+' exceeds uint32');terms[k]=o[f];
  }
  for(const k of ['budget','cap','allowance'])assert.ok(BigInt(terms[k])>0n,k+' must be greater than zero');
  assert.ok(BigInt(terms.cap)<=BigInt(terms.budget),'cap must not exceed budget');
  assert.ok(BigInt(terms.starts)<BigInt(terms.ends),'starts must precede ends');
  assert.ok(Number(terms.ends)>now,'ends must be in the future');
  assert.ok(Number(terms.ends)-Number(terms.starts)<=366*86400,'validity window exceeds one year');
  return {roles,terms,taskText:o['task-text']};
}
export function accountRowFrom(loaded,o){
  const {record}=loaded;const {roles,terms,row,index}=accountRow(loaded,o);
  const filled={...row,label:'NwetaPolicyAccount',roles,terms,taskText:o['task-text'],predictedAddress:predicted(BigInt(row.nonce))};
  const data=expectedData(record,filled),gas=BigInt(row.gasLimit),maxFee=BigInt(record.maxFeePerGasWei);
  filled.unsignedTransaction={chainId:196,type:2,from:OWNER,to:null,nonce:hex(row.nonce),value:'0x0',data,gas:hex(gas),maxFeePerGas:hex(maxFee),maxPriorityFeePerGas:hex(record.maxPriorityFeePerGasWei)};
  filled.maximumWei=String(gas*maxFee);
  const transactions=record.transactions.map((r,i)=>i===index?filled:r);
  return {...record,stage:'d8 Stage 3 with account',authorization:'pending: requires explicit owner approval of this exact record',
    parentRecord:{path:loaded.path,sha256:loaded.sha256},transactions,maximumWei:String(transactions.reduce((t,r)=>t+BigInt(r.maximumWei),0n))};
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const [command,...rest]=process.argv.slice(2);
  const opts={};for(let i=0;i<rest.length;i+=2){assert.match(rest[i],/^--/,'Bad option '+rest[i]);opts[rest[i].slice(2)]=rest[i+1];}
  const recordPath=opts.record??'docs/xlayer-stage-three.json',log=opts.log??'docs/stage-three-submissions.log';
  const {rpc,local}=stageRpc(),chain=new Chain(rpc),loaded=loadRecord(recordPath);
  const print=v=>console.log(JSON.stringify(v,(k,x)=>typeof x==='bigint'?String(x):x,2));
  if(command==='reconcile')print(await reconcile(chain,loaded,log));
  else if(command==='preflight'){const s=await reconcile(chain,loaded,log);assert.ok(s.next!==null,'Nothing open');print({index:s.next,...await preflight(chain,loaded,s.next)});}
  else if(command==='execute'){
    if(!local)checkApproval(recordPath);else if(opts.account)throw Error('Keystore signing is mainnet-only');
    print(await execute(chain,loaded,log,{local,account:opts.account??'nweta-xlayer-mainnet',maxSteps:Number(opts['max-steps']??Infinity)}));
  }else if(command==='verify'){
    const s=await reconcile(chain,loaded,log);const confirmed=s.rows.filter(r=>r.status==='confirmed');
    const out={stage:'d8 Stage 3',record:{path:loaded.path,sha256:loaded.sha256},verifiedAt:new Date().toISOString(),rpc:local?'local fork':'X Layer mainnet',
      liveNonce:s.liveNonce,confirmed,open:s.rows.filter(r=>r.status!=='confirmed').map(r=>r.label),
      totalCostWei:String(confirmed.reduce((t,r)=>t+BigInt(r.costWei),0n))};
    out.complete=out.open.length===0&&confirmed.length===loaded.record.transactions.length;
    if(opts.out)writeFileSync(opts.out,JSON.stringify(out,null,2)+'\n');print(out);
    if(!out.complete){console.error('Stage 3 is NOT complete: '+out.open.length+' row(s) open.');process.exitCode=2;}
  }else if(command==='resolve'){
    // Explicit operator resolution of an unresolved intent. Refuses while anything is pending or the nonce moved.
    assert.match(opts.nonce??'',/^\d+$/,'--nonce is required');assert.ok((opts.reason??'').length>=10,'--reason must say what was checked');
    const live=await chain.nonce('latest'),pending=await chain.nonce('pending');
    assert.equal(pending,live,'A transaction is pending; wait for it instead of resolving');
    assert.equal(live,BigInt(opts.nonce),'The nonce has moved: the transaction was mined. Reconcile instead of resolving.');
    const intent=readJournal(log).findLast(e=>e.nonce===Number(opts.nonce)&&e.event==='intent');
    if(intent){const h=await findByNonce(chain,BigInt(opts.nonce),intent.block);assert.equal(h,null,'A transaction with this nonce exists: '+h);}
    journal(log,{event:'resolved',nonce:Number(opts.nonce),reason:opts.reason,liveNonce:String(live)});
    print({resolved:Number(opts.nonce)});
  }else if(command==='account'){const out=accountRowFrom(loaded,opts);const file=opts.out??'docs/xlayer-stage-three-account.json';
    writeFileSync(file,JSON.stringify(out,null,2)+'\n');print({written:file,maximumWei:out.maximumWei,account:out.transactions.at(-1).predictedAddress});}
  else throw Error('Usage: node protocol/stage-three.mjs reconcile|preflight|execute|verify|resolve|account ...');
}
