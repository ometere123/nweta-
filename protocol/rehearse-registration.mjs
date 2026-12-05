import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {alternatives, composite, originals, reference} from './catalog.mjs';
import {encodeInputs, pack} from './netlist.mjs';
import {TapeRpc, decodeDecisionProof} from './rpc.mjs';
import {flagshipPrimitives, flagshipRoot} from './flagship.mjs';
import {arithmeticBlocks, arithmeticWrappers, directSumRoot} from './hierarchical.mjs';
import {gasWithHeadroom} from './sdk.mjs';
import {discoverOffer,redeemPurchase} from './x402.mjs';
import {forkSeller} from './rehearse-x402.mjs';

const port = process.argv[2] ?? '8562';
if (!/^\d{4,5}$/.test(port)) throw Error('Expected a local Anvil port');
const browserSetup=process.argv[3]==='browser';
const inventory=process.argv[3]==='inventory';
const optimized = process.argv[3] === 'shared'||browserSetup||inventory;
// NWETA_ARITHMETIC=d8 selects the 312-NAND modular candidate; the default is the flat flagship.
const modular = optimized&&process.env.NWETA_ARITHMETIC==='d8';
if(process.env.NWETA_ARITHMETIC&&!modular)throw Error('Only NWETA_ARITHMETIC=d8 with a shared mode is supported');
const url = 'http://127.0.0.1:' + port;
const rpc = new TapeRpc(url);
const cast = (...args) => execFileSync('cast', args.map(String), {encoding:'utf8'}).trim();
const processor = '0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355';
const transistors = '0x8e71FC45ff47E5a7bA1ad2960793ebAdD2739D9e';
const factory = '0x1f09DAeFA827f02CBb40967cc91b259763760761';
const sender = '0x000000000000000000000000000000000000dEaD';
const call = (...args) => cast('call', ...args, '--rpc-url', url);
const number = value => BigInt(value.split(/\s/)[0]);
const receipts=[];
const transaction = (payload, value, actor = sender) => {
  const explicit=payload[0]==='--gas-limit';
  const body=explicit?payload.slice(2):payload;
  const estimate=inventory?number(cast('estimate','--value',value,'--from',actor,'--rpc-url',url,...body)):undefined;
  const gasLimit=estimate?(estimate*120n+99n)/100n:undefined;
  const options=explicit||!gasLimit?payload:['--gas-limit',String(gasLimit),...payload];
  const receipt = JSON.parse(cast('send','--value',value,'--from',actor,'--unlocked','--rpc-url',url,'--json',...options));
  assert.equal(BigInt(receipt.status),1n,'fork receipt '+receipt.transactionHash+' consumed '+BigInt(receipt.gasUsed)+' gas');
  receipts.push({receipt,bucket:'transaction',estimate});
  return receipt;
};
const send = (target, signature, args, value, actor) => {
  const receipt=transaction([target,signature,...args],value,actor);
  receipts.at(-1).bucket=signature.startsWith('mint(')&&target!==transistors||signature.startsWith('configureMinter(')
    ?'fork USDC funding':signature;
  return receipt;
};

const version = await rpc.rpc('web3_clientVersion');
assert.match(version, /^anvil\//i);
const start = await rpc.pin();
assert.equal(call(factory,'isCPU(address)(bool)',processor),'true');
assert.equal(call(processor,'transistors()(address)').toLowerCase(),transistors.toLowerCase());
const snapshot = await rpc.rpc('evm_snapshot');
let retainFixture=false;
let failed=false;
try {
  await rpc.rpc('anvil_impersonateAccount',[sender]);
  await rpc.rpc('anvil_setBalance',[sender,'0xde0b6b3a7640000']);
  const unit = number(call(transistors,'mintPrice()(uint256)'));
  const protocolFee = number(call(transistors,'protocolFee()(uint256)'));
  const tapeFee = number(call(processor,'TAPEOUT_FEE()(uint256)'));
  const catalog = new Map([...originals(),...alternatives()].map(c => [c.id,c]));
  const rules = ['C03','C04','C06','C07','C08','C12','C13'];
  const targets = {};
  let totalGas = 0n;
  let totalValue = 0n;
  const pay = (...args) => {
    const receipt = send(...args);
    totalGas += BigInt(receipt.gasUsed);
    totalValue += args[3];
    return receipt;
  };
  const nand=modular?312:optimized?632:2367;
  pay(transistors,'mint(uint256,uint256)',[0,nand],BigInt(nand)*unit+protocolFee);
  pay(transistors,'mint(uint256,uint256)',[1,1],unit+protocolFee);
  const tapedOut = cast('keccak','TapedOut(uint256,address,uint32,uint32)');
  async function register(circuit) {
    const receipt = pay(processor,'tapeout(bytes,uint32,uint32)',[circuit.netlist,circuit.nIn,circuit.nOut],tapeFee);
    const event = receipt.logs.find(log => log.address.toLowerCase() === processor.toLowerCase() && log.topics[0] === tapedOut);
    assert.ok(event);
    const id = BigInt(event.topics[1]).toString();
    const block = receipt.blockNumber;
    const metadata = await rpc.metadata(processor,id,block);
    for (const [key,value] of Object.entries(metadata)) assert.equal(value,circuit[key],key);
    assert.equal(call(processor,'ownerOf(uint256)(address)',id).toLowerCase(),sender.toLowerCase());
    const input='0x'+'00'.repeat(Math.ceil(circuit.nIn/8));
    const prior='0x'+'00'.repeat(Math.ceil(circuit.nState/8));
    const evaluationData=circuit.nState
      ?cast('calldata','step(uint256,bytes,bytes)',id,prior,input)
      :cast('calldata','eval(uint256,bytes)',id,input);
    const evaluationGas=Number(BigInt(await rpc.rpc('eth_estimateGas',[{to:processor,data:evaluationData}])));
    console.log(circuit.id, {id, gas:Number(BigInt(receipt.gasUsed)), evaluationGas, block});
    return {...circuit, processor, id, block};
  }
  let root;
  if(optimized){
    if(modular){
      // 8-bit direct profile: one shared sum block, a standalone wrapper for budget
      // and reserve, the flat comparator, and a root that invokes the blocks itself.
      const primitives=flagshipPrimitives();
      const blocks=arithmeticBlocks(8);
      targets.sumBlock=await register(blocks.sumBlock);
      // The modular comparator wrapper is discarded; its placeholder ID is never published.
      const unused={...blocks.compareBlock,processor,id:'0'};
      targets.sum=await register(arithmeticWrappers(8,{sumBlock:targets.sumBlock,compareBlock:unused}).sum);
      for(const key of ['compare','repeat','brake'])targets[key]=await register(primitives[key]);
      root=await register(directSumRoot(8,targets));
    }else{
      for(const [key,circuit] of Object.entries(flagshipPrimitives()))targets[key]=await register(circuit);
      root=await register(flagshipRoot(targets));
    }
    const values={used:90,amount:10,allowance:100,delegated:1,now:20,starts:20,ends:30,seen:0,cleared:0,violation:0,reset:0};
    for(const [changes,prior,output,state] of [
      [{},'0x00','0x03','0x00'],
      [{amount:11},'0x00','0x02','0x00'],
      [{seen:1},'0x00','0x02','0x00'],
      [{violation:1},'0x00','0x00','0x01'],
      [{},'0x01','0x00','0x01'],
      [{reset:1},'0x01','0x03','0x00'],
    ]){
      assert.deepEqual(await rpc.run(processor,root.id,root,encodeInputs(root.fields,{...values,...changes}),prior,root.block),{output,state});
    }
    console.log({chain:196,forkStart:start,totalGas:String(totalGas),totalNativeValueWei:String(totalValue),checks:'six shared REF vectors passed'});
  }else{
    for (const rule of rules) targets[rule] = await register(catalog.get(rule));
    root = await register(composite('R02',targets));
    const values = { 'C12.used':10, 'C12.amount':25, 'C12.allowance':100, 'C12.delegated':1, 'C13.now':40, 'C13.starts':0, 'C13.ends':50, 'C07.seen':0, 'C07.cleared':0, 'C08.violation':0, 'C08.reset':0 };
    for (const [override,prior,expected] of [
      [{},0,{output:'0x01',state:'0x00'}],
      [{'C12.amount':100},0,{output:'0x00',state:'0x00'}],
      [{'C08.violation':1},0,{output:'0x00',state:'0x01'}],
      [{},1,{output:'0x00',state:'0x01'}],
      [{'C08.reset':1},1,{output:'0x01',state:'0x00'}],
    ]) {
      assert.deepEqual(await rpc.run(processor,root.id,root,encodeInputs(root.fields,{...values,...override}),pack([prior]),root.block),expected);
    }
    for (const [rule,params] of Object.entries({C03:{spent:0xffffffff,amount:1,limit:0xffffffff}, C04:{balance:100,amount:25,reserve:75},C06:{amount:26,threshold:25,votes:0b101,required:2}})) {
      const target = targets[rule];
      const expected = reference(rule,params);
      assert.deepEqual(await rpc.run(processor,target.id,target,encodeInputs(target.fields,params),'0x',root.block),{output:pack(expected.out),state:pack(expected.state)});
    }
    console.log({chain:196,forkStart:start,totalGas:String(totalGas),totalNativeValueWei:String(totalValue),checks:'5 R02 vectors and 3 numeric vectors passed'});

  }

  const contracts = fileURLToPath(new URL('../contracts/',import.meta.url));
  const deploy = async (contract, signature, args) => {
    const bytecode = execFileSync('forge',['inspect',contract,'bytecode'],{cwd:contracts,encoding:'utf8'}).trim();
    const encoded = cast('abi-encode',signature,...args);
    const request = {from:sender, data:bytecode+encoded.slice(2)};
    const budget = BigInt(await rpc.rpc('eth_estimateGas',[request]));
    const hash = await rpc.rpc('eth_sendTransaction',[{...request,gas:'0x'+(budget*12n/10n).toString(16)}]);
    let receipt;
    for (let attempt=0;attempt<20 && !receipt;attempt++){
      receipt = await rpc.rpc('eth_getTransactionReceipt',[hash]);
      if (!receipt) await delay(250);
    }
    assert.ok(receipt,'missing local deployment receipt');
    assert.equal(BigInt(receipt.status),1n);
    receipts.push({receipt,bucket:contract,estimate:budget});
    console.log(contract,{gas:Number(BigInt(receipt.gasUsed))});
    return receipt.contractAddress;
  };
  const descriptors = {};
  for (const [key,circuit] of [...Object.entries(targets),['R02',root]]) {
    const shape = [circuit.nIn,circuit.nOut,circuit.nState,circuit.gateCount];
    const children = circuit.refs?.map(key=>descriptors[key]) ?? circuit.children?.map(child => descriptors[child.rule]) ?? [];
    descriptors[key] = await deploy('PolicyCircuit','f(address,address,uint256,bytes32,uint32[4],address[])',
      [factory,processor,circuit.id,cast('keccak',circuit.netlist),'['+shape+']','['+children+']']);
  }
  const agent = '0x00000000000000000000000000000000000000a1';
  const approver = '0x00000000000000000000000000000000000000b1';
  const guard1='0x00000000000000000000000000000000000000d1';
  const guard2='0x00000000000000000000000000000000000000d2';
  const recipient = '0x00000000000000000000000000000000000000c1';
  const usdc = '0xB6CEceAB302E2E4948951eE7843FC24E92933061';
  if(browserSetup){
    const replacement='0x00000000000000000000000000000000000000e1';
    const replacementApprover='0x00000000000000000000000000000000000000b2';
    const minter=call(usdc,'masterMinter()(address)');
    for(const actor of [agent,approver,guard1,guard2,replacement,replacementApprover,minter]){
      await rpc.rpc('anvil_impersonateAccount',[actor]);
      await rpc.rpc('anvil_setBalance',[actor,'0xde0b6b3a7640000']);
    }
    send(usdc,'configureMinter(address,uint256)',[sender,2000000],0,minter);
    send(usdc,'mint(address,uint256)',[sender,2000000],0);
    console.log(JSON.stringify({browserFixture:{url,descriptors,owner:sender,agent,approver,guard1,guard2,recipient,replacement,replacementApprover}}));
    retainFixture=true;
  }else{
  const task = cast('keccak','fork-demo-task');
  const block = await rpc.rpc('eth_getBlockByNumber',['latest',false]);
  const now = Number(BigInt(block.timestamp));
  const policy = [1000000,500000,100000,250000,600000,now-1,now+3600];
  const account = await deploy('NwetaPolicyAccount','f(address,address,address,address,(uint32,uint32,uint32,uint32,uint32,uint32,uint32),bytes32,address,address[5])',
    [sender,agent,approver,usdc,'('+policy+')',task,recipient,'['+(optimized?[descriptors.sum,descriptors.sum,descriptors.compare,'0x'+'00'.repeat(20),descriptors.R02]:['C03','C04','C06','C08','R02'].map(key=>descriptors[key]))+']']);
  const minterAuthority = call(usdc,'masterMinter()(address)');
  for (const actor of [agent,minterAuthority]) {
    await rpc.rpc('anvil_impersonateAccount',[actor]);
    await rpc.rpc('anvil_setBalance',[actor,'0xde0b6b3a7640000']);
  }
  send(usdc,'configureMinter(address,uint256)',[sender,2000000],0,minterAuthority);
  send(usdc,'mint(address,uint256)',[sender,2000000],0);
  send(usdc,'transfer(address,uint256)',[account,2000000],0);
  send(account,'configureRecoveryGuardians(address[],uint8)',['['+[guard1,guard2]+']',2],0);
  send(account,'accept(bytes32)',[call(account,'terms()(bytes32)')],0,agent);
  const intent = (amount,nonce) => '('+[recipient,amount,nonce,now+1800,task]+')';
  const execute = 'execute((address,uint32,uint64,uint64,bytes32))';
  async function executePayment(amount,nonce,actor) {
    const args = [account,execute,intent(amount,nonce)];
    const data=cast('calldata',execute,intent(amount,nonce));
    const estimate=BigInt(await rpc.rpc('eth_estimateGas',[{from:actor,to:account,data}]));
    const head=await rpc.rpc('eth_getBlockByNumber',['latest',false]);
    const limit=gasWithHeadroom(estimate,BigInt(head.gasLimit));
    console.log({actor,estimate:String(estimate),limit:String(limit)});
    const receipt=transaction(['--gas-limit',String(limit),...args],0,actor);
    receipts.at(-1).bucket='payment';
    return receipt;
  }
  const balanceBefore = number(call(usdc,'balanceOf(address)(uint256)',recipient));
  const humanPayment = await executePayment(100000,0,sender);
  let agentPayment;
  if(optimized){
    const seller=await forkSeller({rpc,account,actor:agent,recipient});
    try{
      const offer=await discoverOffer(seller);
      await assert.rejects(discoverOffer({...seller,maxAmount:'0.19'}),/price exceeds/);
      agentPayment=await executePayment(Number(offer.amount),0,agent);
      const redeem=offer=>redeemPurchase({...seller,offer,transaction:agentPayment.transactionHash});
      assert.deepEqual(await (await redeem(offer)).json(),{report:'Fork settlement verified'});
      assert.equal((await redeem(offer)).status,200);
      await assert.rejects(redeem(await discoverOffer(seller)),/rejected/);
      console.log('Paid HTTP resource, retry and excessive price rejection passed.');
    }finally{await seller.close();}
  }else agentPayment=await executePayment(200000,0,agent);
  const denial = await executePayment(600000,1,agent);
  assert.equal(number(call(usdc,'balanceOf(address)(uint256)',recipient)),balanceBefore+300000n);
  assert.equal(number(call(account,'nonce()(uint64)')),1n);
  assert.equal(number(call(account,'agentNonce()(uint64)')),2n);
  assert.equal(call(account,'agentBrakeState()(bytes)'),'0x01');
  assert.equal(call(account,'brakeState()(bytes)'),'0x00');
  const cases=[[humanPayment,true],[agentPayment,true],[denial,false]];
  if(optimized){
    await rpc.rpc('anvil_impersonateAccount',[approver]);
    await rpc.rpc('anvil_setBalance',[approver,'0xde0b6b3a7640000']);
    cases.push([await executePayment(300000,1,sender),false]);
    send(account,'approve((address,uint32,uint64,uint64,bytes32),address)',[intent(300000,2),sender],0,approver);
    cases.push([await executePayment(300000,2,sender),true]);
    assert.equal(number(call(usdc,'balanceOf(address)(uint256)',recipient)),balanceBefore+600000n);

  }
  const decisionTopic = cast('keccak','PaymentDecision(bytes32,address,address,uint32,bool)');
  const proofTopic = cast('keccak','DecisionProof(bytes32,address,bytes,bytes,bytes,bytes)');
  const replayTargets = new Map(Object.entries(descriptors).map(([key,value]) => [value.toLowerCase(),key==='R02'?root:targets[key]]));
  for (const [receipt,paid] of cases) {
    const decision = receipt.logs.find(log=>log.topics[0]===decisionTopic);
    assert.ok(decision);
    assert.equal(BigInt('0x'+decision.data.slice(-64)),paid?1n:0n);
    const proofs = receipt.logs.filter(log=>log.address.toLowerCase()===account.toLowerCase()&&log.topics[0]===proofTopic);
    assert.equal(proofs.length,optimized?4:5);
    for (const proof of proofs) {
      assert.equal(proof.topics[1],decision.topics[1]);
      const target = replayTargets.get('0x'+proof.topics[2].slice(-40).toLowerCase());
      assert.ok(target);
      const vector = decodeDecisionProof(proof.data);
      const result = await rpc.run(processor,target.id,target,vector.input,vector.prior,receipt.blockNumber);
      assert.deepEqual(result,{state:vector.next,output:vector.output});
    }
    console.log('fork payment',{paid,gas:Number(BigInt(receipt.gasUsed)),replayed:proofs.length});
    const evidence = await rpc.replayDecision(receipt.transactionHash,account);
    assert.equal(evidence.allMatch,true);
    assert.equal(evidence.paid,paid);
  }
  if(optimized){
    await rpc.rpc('evm_mine'); // Keep fork-only mutations out of payment receipt blocks.
    const implementation='0x977f217887E085D298Cb3819cDAD5A0ee35F29B2';
    const code=await rpc.rpc('eth_getCode',[implementation,'latest']);
    await rpc.rpc('anvil_setCode',[implementation,'0x60006000fd']);
    await assert.rejects(rpc.rpc('eth_call',[{from:sender,to:account,data:cast('calldata',execute,intent(100001,3))},'latest']),/revert/i);
    assert.equal(number(call(account,'nonce()(uint64)')),3n);
    send(account,'resetAgentBrake()',[],0);
    assert.equal(call(account,'agentBrakeState()(bytes)'),'0x00');
    await rpc.rpc('anvil_setCode',[implementation,code]);
  }
  const replacement='0x00000000000000000000000000000000000000e1';
  const replacementApprover='0x00000000000000000000000000000000000000e2';
  for(const actor of [guard1,guard2,replacement]){
    await rpc.rpc('anvil_impersonateAccount',[actor]);
    await rpc.rpc('anvil_setBalance',[actor,'0xde0b6b3a7640000']);
  }
  send(account,'revoke()',[],0);
  send(account,'scheduleRecovery(address,address)',[replacement,replacementApprover],0,guard1);
  const proposal=number(call(account,'recoveryId()(uint256)'));
  for(const actor of [guard1,guard2])send(account,'approveRecovery(uint256)',[proposal],0,actor);
  await rpc.rpc('evm_increaseTime',[86401]);
  await rpc.rpc('evm_mine');
  send(account,'executeRecovery()',[],0,replacement);
  assert.equal(call(account,'owner()(address)').toLowerCase(),replacement);
  assert.equal(call(account,'approver()(address)').toLowerCase(),replacementApprover);
  const exitBefore=number(call(usdc,'balanceOf(address)(uint256)',replacement));
  send(account,'close()',[],0,replacement);
  assert.equal(number(call(usdc,'balanceOf(address)(uint256)',replacement)),exitBefore+(optimized?1400000n:1700000n));
  send(usdc,'configureMinter(address,uint256)',[sender,10],0,minterAuthority);
  send(usdc,'mint(address,uint256)',[sender,10],0);
  send(usdc,'transfer(address,uint256)',[account,10],0);
  send(account,'recoverLateDeposit()',[],0,replacement);
  assert.equal(number(call(usdc,'balanceOf(address)(uint256)',replacement)),exitBefore+(optimized?1400010n:1700010n));
  assert.equal(number(call(usdc,'balanceOf(address)(uint256)',account)),0n);
  console.log('Fork recovery, expiry, and late deposit reconciliation passed.');
  const totals={};
  for(const {receipt,bucket} of receipts){
    totals[bucket]=(totals[bucket]??0)+Number(BigInt(receipt.gasUsed));
  }
  console.log(JSON.stringify({gasByOperation:totals,transactionCount:receipts.length}));
  if(inventory){
    const oracle='0x420000000000000000000000000000000000000F';
    const maxFee=50_000_000n;
    const rows=[];
    for(const {receipt,bucket,estimate} of receipts){
      if(bucket==='fork USDC funding')continue;
      const tx=await rpc.rpc('eth_getTransactionByHash',[receipt.transactionHash]);
      const gas=BigInt(tx.gas);
      const bytes=(tx.input.length-2)/2;
      // Allow 256 envelope/signature bytes in addition to exact calldata.
      const l1=number(call(oracle,'getL1FeeUpperBound(uint256)(uint256)',bytes+256));
      const operator=number(call(oracle,'getOperatorFee(uint256)(uint256)',gas));
      rows.push({function:bucket,from:tx.from,to:tx.to,unsignedCalldata:tx.input,
        nativeValueWei:String(BigInt(tx.value)),estimatedGas:String(estimate),
        rehearsedGas:String(BigInt(receipt.gasUsed)),gasLimit:String(gas),
        maxFeePerGasWei:String(maxFee),l1FeeUpperBoundWei:String(l1),operatorFeeWei:String(operator),
        maximumWei:String(BigInt(tx.value)+gas*maxFee+l1+operator),
        receipt:{hash:receipt.transactionHash,contract:receipt.contractAddress,topics:receipt.logs.map(log=>log.topics[0])}});
    }
    console.log(JSON.stringify({settlementInventory:{forkBlock:Number(BigInt(start)),rows,
      maxWei:String(rows.reduce((sum,row)=>sum+BigInt(row.maximumWei),0n))}}));
  }
  }
} catch(error) {
  failed=true;
  throw error;
} finally {
  if(!retainFixture){
    try { assert.equal(await rpc.rpc('evm_revert',[snapshot]),true); }
    catch(error) {
      if(!failed)throw error;
      console.error('Local fork snapshot could not be restored. Restart the dedicated fork before retrying.');
    }
  }
}
