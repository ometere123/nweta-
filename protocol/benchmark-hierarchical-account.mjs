// Compile the benchmark-only constructor in an isolated temp directory.
// The release source and browser bytecode stay untouched.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {cpSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

export async function measureAccount({rpc,url,contracts,sender,descriptors,circuits,width,mode='full'}){
  assert.match(await rpc.rpc('web3_clientVersion'),/^anvil\//i);
  assert.match(url,/^http:\/\/127\.0\.0\.1:\d+$/);
  const cast=(...args)=>execFileSync('cast',args.map(String),{encoding:'utf8'}).trim();
  let source=contracts;
  if(width){
    source=mkdtempSync(join(tmpdir(),'nweta-ref-account-'));
    cpSync(join(contracts,'src'),join(source,'src'),{recursive:true});
    cpSync(join(contracts,'foundry.toml'),join(source,'foundry.toml'));
    const path=join(source,'src','NwetaPolicyAccount.sol');
    const contract=readFileSync(path,'utf8');
    const pin='circuits[0].gateCount()!=444||circuits[2].gateCount()!=157||circuits[4].gateCount()!=790';
    assert.ok(contract.includes(pin));
    let patched=contract.replace(pin,
      `circuits[0].gateCount()!=${circuits.sum.gateCount}||circuits[2].gateCount()!=${circuits.compare.gateCount}||circuits[4].gateCount()!=${circuits.root.gateCount}`);
    if(mode==='direct'){
      // The root reaches the budget wrapper's own sum blocks directly. Bind
      // every root sum block to the wrapper's first child and the comparators.
      const n=32/width;
      const closure=/circuits\[4\]\.childCount\(\)!=5\|\|circuits\[4\]\.childAt\(1\)!=circuits\[0\]\|\|\s*circuits\[4\]\.childAt\(2\)!=circuits\[2\]\|\|circuits\[4\]\.childAt\(3\)!=circuits\[2\]/;
      assert.match(patched,closure);
      const blocks=Array.from({length:n},(_,i)=>`circuits[4].childAt(${i+1})!=circuits[0].childAt(0)`).join('||');
      const wrapperBlocks=Array.from({length:n},(_,i)=>`circuits[0].childAt(${i})!=circuits[0].childAt(0)`).join('||');
      patched=patched.replace(closure,`circuits[4].childCount()!=${n+4}||circuits[0].childCount()!=${n}||${wrapperBlocks}||${blocks}||`+
        `circuits[4].childAt(${n+1})!=circuits[2]||circuits[4].childAt(${n+2})!=circuits[2]`);
      // The standalone wrapper is outside the root closure, so verify it too.
      const once='if(sharedArithmetic)compositeCircuit.verify();';
      assert.ok(patched.includes(once));
      patched=patched.replace(once,'if(sharedArithmetic){compositeCircuit.verify();budgetCircuit.verify();}');
    }
    writeFileSync(path,patched);
  }
  const code=execFileSync('forge',['inspect','NwetaPolicyAccount','bytecode'],{cwd:source,encoding:'utf8'}).trim();
  const agent='0x00000000000000000000000000000000000000a1';
  const approver='0x00000000000000000000000000000000000000b1';
  const recipient='0x00000000000000000000000000000000000000c1';
  const asset='0xB6CEceAB302E2E4948951eE7843FC24E92933061';
  const task=cast('keccak','nweta-benchmark-task');
  const minter=cast('call',asset,'masterMinter()(address)','--rpc-url',url);
  for(const actor of [agent,approver,minter]){
    await rpc.rpc('anvil_impersonateAccount',[actor]);
    await rpc.rpc('anvil_setBalance',[actor,'0xde0b6b3a7640000']);
  }
  const now=Number(BigInt((await rpc.rpc('eth_getBlockByNumber',['latest',false])).timestamp));
  const config=[1000000,500000,100000,250000,600000,now-1,now+3600];
  const encoded=cast('abi-encode','f(address,address,address,address,(uint32,uint32,uint32,uint32,uint32,uint32,uint32),bytes32,address,address[5])',
    sender,agent,approver,asset,'('+config+')',task,recipient,
    '['+[descriptors.sum,descriptors.sum,descriptors.compare,'0x'+'00'.repeat(20),descriptors.root]+']');
  async function transaction(request){
    const estimate=BigInt(await rpc.rpc('eth_estimateGas',[request]));
    const gas=(estimate*120n+99n)/100n;
    const hash=await rpc.rpc('eth_sendTransaction',[{...request,gas:'0x'+gas.toString(16)}]);
    let receipt;
    for(let attempt=0;attempt<16&&!receipt;attempt++){
      receipt=await rpc.rpc('eth_getTransactionReceipt',[hash]);
      if(!receipt){
        if(attempt===2)await rpc.rpc('evm_mine');
        await delay(250);
      }
    }
    assert.equal(receipt?.status,'0x1');
    return {hash,gas:Number(BigInt(receipt.gasUsed)),estimate:Number(estimate),contract:receipt.contractAddress};
  }
  const deployment=await transaction({from:sender,data:code+encoded.slice(2)});
  const account=deployment.contract;
  const send=(from,to,signature,...args)=>transaction({from,to,data:cast('calldata',signature,...args)});
  await send(minter,asset,'configureMinter(address,uint256)',sender,2000000);
  await send(sender,asset,'mint(address,uint256)',account,2000000);
  const terms=cast('call',account,'terms()(bytes32)','--rpc-url',url);
  await send(agent,account,'accept(bytes32)',terms);
  const type='(address,uint32,uint64,uint64,bytes32)';
  const intent=(amount,nonce)=>'('+[recipient,amount,nonce,now+1800,task]+')';
  const execute=(from,amount,nonce)=>send(from,account,'execute('+type+')',intent(amount,nonce));
  const decisions=[
    ['human',await execute(sender,100000,0),true],
    ['agent',await execute(agent,200000,0),true],
    ['denial',await execute(agent,600000,1),false],
    ['needsApproval',await execute(sender,300000,1),false],
  ];
  await send(approver,account,'approve('+type+',address)',intent(300000,2),sender);
  decisions.push(['approved',await execute(sender,300000,2),true]);
  for(const [label,result,expected] of decisions){
    const evidence=await rpc.replayDecision(result.hash,account);
    assert.ok(evidence.allMatch&&evidence.circuits.length===4&&evidence.paid===expected,label);
  }
  assert.equal(cast('call',account,'agentBrakeState()(bytes)','--rpc-url',url),'0x01');
  assert.equal(cast('call',account,'brakeState()(bytes)','--rpc-url',url),'0x00');
  return {deploymentGas:deployment.gas,payments:Object.fromEntries(decisions.map(([key,result])=>
    [key,{gas:result.gas,estimate:result.estimate}])),replayed:20};
}
