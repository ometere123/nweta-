// A localhost-only registration and runtime benchmark. Never signs or uses
// the owner's wallet. Each candidate runs in an isolated Anvil snapshot.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {TapeRpc} from './rpc.mjs';
import {arithmeticBlocks,arithmeticWrappers,localNand} from './hierarchical.mjs';
import {flagshipPrimitives,flagshipRoot} from './flagship.mjs';
import {encodeInputs,evaluate} from './netlist.mjs';
import {measureAccount} from './benchmark-hierarchical-account.mjs';

const [port,...selected]=process.argv.slice(2);
if(!/^\d{4,5}$/.test(port??''))throw Error('A localhost Anvil port is required');
const choices=selected.filter(item=>item!=='--accounts');
const widths=choices.length?choices.map(Number):[8,16,4];
assert.ok(widths.every(width=>[8,16,4,0].includes(width)));
const url='http://127.0.0.1:'+port;
const rpc=new TapeRpc(url);
const processor='0x57f319cf056f72f48cf1dbb670f2a3db007aa355';
const factory='0x1f09DAeFA827f02CBb40967cc91b259763760761';
const transistors='0x8e71FC45ff47E5a7bA1ad2960793ebAdD2739D9e';
const sender='0x000000000000000000000000000000000000dEaD';
const contracts=fileURLToPath(new URL('../contracts/',import.meta.url));
const cast=(...args)=>execFileSync('cast',args.map(String),{encoding:'utf8'}).trim();
const calldata=(...args)=>cast('calldata',...args);
const call=(...args)=>cast('call',...args,'--rpc-url',url);
const numeric=(...args)=>BigInt(call(...args).split(/\s/)[0]);
const hex=value=>'0x'+BigInt(value).toString(16);
const estimate=async request=>BigInt(await rpc.rpc('eth_estimateGas',[{from:sender,...request}]));
const describe=error=>error.message.split('\n').at(0);
const context=await rpc.rpc('web3_clientVersion');
assert.match(context,/^anvil\//i);
const startingBlock=await rpc.pin();
assert.equal(call(factory,'isCPU(address)(bool)',processor),'true');
const implementation='0x977f217887e085d298cb3819cdad5a0ee35f29b2';
assert.equal(call('0xf70d1ed4f62CF3780157B0b421b7E2F45bD0991C','implementation()(address)').toLowerCase(),implementation);
assert.equal(cast('keccak',await rpc.rpc('eth_getCode',[processor,startingBlock])),
  '0x57aa306fd0be97087da3534e03398f5ff4efd533b5be4e45a405ce86fa6717d5');
assert.equal(cast('keccak',await rpc.rpc('eth_getCode',[implementation,startingBlock])),
  '0x7a15c353205e5245f40f5f5524542a982a4bb3b9a28476e4f10845163f941b30');
const descriptorCode=execFileSync('forge',['inspect','PolicyCircuit','bytecode'],{cwd:contracts,encoding:'utf8'}).trim();
const topic=cast('keccak','TapedOut(uint256,address,uint32,uint32)');
const mintPrice=numeric(transistors,'mintPrice()(uint256)');
const mintFee=numeric(transistors,'protocolFee()(uint256)');
const tapeFee=numeric(processor,'TAPEOUT_FEE()(uint256)');
const original=flagshipPrimitives();

async function transact(request){
  const gas=await estimate(request);
  const hash=await rpc.rpc('eth_sendTransaction',[{from:sender,...request,gas:hex((gas*120n+99n)/100n)}]);
  let receipt;
  for(let attempt=0;attempt<16&&!receipt;attempt++){
    receipt=await rpc.rpc('eth_getTransactionReceipt',[hash]);
    if(!receipt){
      if(attempt===2)await rpc.rpc('evm_mine');
      await delay(250);
    }
  }
  assert.equal(receipt?.status,'0x1');
  return receipt;
}

for(const width of widths){
  const snapshot=await rpc.rpc('evm_snapshot');
  const rows={};
  let value=0n,registrationGas=0n,descriptorGas=0n;
  try{
    await rpc.rpc('anvil_impersonateAccount',[sender]);
    await rpc.rpc('anvil_setBalance',[sender,hex(10n**18n)]);
    const blocks=width?arithmeticBlocks(width):{};
    // Sample metadata for inventory construction only. Publish real children
    // first and bind the final graph from receipt-derived IDs below.
    const placeholder=Object.fromEntries(Object.entries(blocks).map(([key,c],i)=>[key,{...c,processor,id:String(i+1)}]));
    const wrappers=width?arithmeticWrappers(width,placeholder):original;
    const childTemplates={...wrappers,repeat:original.repeat,brake:original.brake};
    const rootTemplate=flagshipRoot(Object.fromEntries(Object.entries(childTemplates).map(([key,c],i)=>[key,{...c,processor,id:String(i+10)}])));
    const nand=[...Object.values(blocks),...Object.values(childTemplates),rootTemplate].reduce((n,c)=>n+localNand(c),0);
    async function register(to,data,amount){
      const receipt=await transact({to,data,value:hex(amount)});
      value+=amount;registrationGas+=BigInt(receipt.gasUsed);
      return receipt;
    }
    for(const [id,count] of [[0,nand],[1,1]])await register(transistors,
      calldata('mint(uint256,uint256)',id,count),BigInt(count)*mintPrice+mintFee);
    const circuits={},descriptors={};
    async function publish(entries){
      for(const [key,circuit] of Object.entries(entries)){
        const receipt=await register(processor,calldata('tapeout(bytes,uint32,uint32)',circuit.netlist,circuit.nIn,circuit.nOut),tapeFee);
        const event=receipt.logs.find(log=>log.address.toLowerCase()===processor&&log.topics[0]===topic);
        assert.ok(event);
        const id=BigInt(event.topics[1]).toString();
        assert.equal(call(processor,'ownerOf(uint256)(address)',id).toLowerCase(),sender.toLowerCase());
        for(const [field,actual] of Object.entries(await rpc.metadata(processor,id,receipt.blockNumber)))assert.equal(actual,circuit[field],field);
        circuits[key]={...circuit,processor,id};
        rows[key]={id,flattenedGates:circuit.gateCount,localNand:localNand(circuit),registrationGas:Number(BigInt(receipt.gasUsed))};
      }
    }
    await publish(blocks);
    const arithmetic=width?arithmeticWrappers(width,circuits):{compare:original.compare,sum:original.sum};
    await publish({...arithmetic,repeat:original.repeat,brake:original.brake});
    await publish({root:flagshipRoot(circuits)});
    for(const kind of [0,1])assert.equal(numeric(transistors,'balanceOf(address,uint256)(uint256)',sender,kind),0n);
    const registry=new Map(Object.values(circuits).map(c=>[c.id,c]));
    const resolve=(cpu,id)=>cpu===processor?registry.get(id):undefined;
    const sample=[
      {used:90,amount:10,allowance:100,delegated:1,now:20,starts:20,ends:30,seen:0,cleared:0,violation:0,reset:0},
      {used:0xffffffff,amount:1,allowance:0xffffffff,delegated:1,now:0xffffffff,starts:0,ends:0xfffffffe,seen:1,cleared:0,violation:1,reset:0},
      {used:0,amount:0xffffffff,allowance:0xffffffff,delegated:1,now:0xffffffff,starts:0xffffffff,ends:0xffffffff,seen:1,cleared:1,violation:0,reset:1},
    ];
    const root=circuits.root;
    const observations=[];
    for(const values of sample)for(const prior of ['0x00','0x01']){
      const input=encodeInputs(root.fields,values);
      const actual=await rpc.run(processor,root.id,root,input,prior,await rpc.pin());
      assert.deepEqual(actual,evaluate(root,input,prior,resolve));
      const tx={to:processor,data:calldata('step(uint256,bytes,bytes)',root.id,prior,input)};
      const measured=await transact(tx);
      const bounded=await rpc.rpc('eth_call',[{...tx,gas:hex(3_000_000n+21_000n)},'latest'])
        .then(()=>true,()=>false);
      observations.push({prior,gas:Number(BigInt(measured.gasUsed)),under3mTransactionEnvelope:bounded});
    }
    for(const [key,circuit] of Object.entries(circuits)){
      const shape=[circuit.nIn,circuit.nOut,circuit.nState,circuit.gateCount];
      const deps=circuit.refs?.map(child=>descriptors[child])??[];
      const abi=cast('abi-encode','f(address,address,uint256,bytes32,uint32[4],address[])',factory,processor,
        circuit.id,cast('keccak',circuit.netlist),'['+shape+']','['+deps+']');
      try{
        const receipt=await transact({data:descriptorCode+abi.slice(2)});
        const address=receipt.contractAddress;
        descriptors[key]=address;
        descriptorGas+=BigInt(receipt.gasUsed);
        rows[key].verifyEstimate=Number(await estimate({to:address,data:calldata('verify()')}));
        if(key==='root'){
          rows[key].boundedRuns=[];
          for(const values of sample)for(const prior of ['0x00','0x01']){
            const data=calldata('run(bytes,bytes)',encodeInputs(root.fields,values),prior);
            rows[key].boundedRuns.push(await estimate({to:address,data}).then(Number,()=>null));
          }
          // The first REF is the brake. A same-pin-count duplicate guard
          // descriptor must fail provenance checking even though widths fit.
          const wrong=[descriptors.repeat,...deps.slice(1)];
          const malformed=cast('abi-encode','f(address,address,uint256,bytes32,uint32[4],address[])',
            factory,processor,circuit.id,cast('keccak',circuit.netlist),'['+shape+']','['+wrong+']');
          await assert.rejects(estimate({data:descriptorCode+malformed.slice(2)}));
          rows[key].wrongChildRejected=true;
        }
      }catch(error){
        rows[key].descriptorError=describe(error);
        break;
      }
    }
    const result={width,forkBlock:Number(BigInt(startingBlock)),nand,latch:1,registrations:Object.keys(circuits).length,
      protocolWei:String(value),registrationGas:Number(registrationGas),descriptorGas:Number(descriptorGas),observations,rows};
    if(selected.includes('--accounts')&&rows.root.boundedRuns?.every(gas=>gas!==null)){
      try{result.account=await measureAccount({rpc,url,contracts,sender,descriptors,circuits,width});}
      catch(error){result.accountError=describe(error);}
    }
    console.log(JSON.stringify(result));
  }catch(error){
    console.log(JSON.stringify({width,forkBlock:Number(BigInt(startingBlock)),error:describe(error),rows}));
    process.exitCode=1;
  }finally{
    assert.equal(await rpc.rpc('evm_revert',[snapshot]),true);
  }
}
