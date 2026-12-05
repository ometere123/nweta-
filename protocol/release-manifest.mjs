import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {originals, composite, compositionSpecs} from './catalog.mjs';
import {bytes} from './netlist.mjs';

const portfolio = originals();
const rules = ['C03','C04','C06','C07','C08','C12','C13'];
const byId = new Map(portfolio.map(circuit => [circuit.id,circuit]));
const implementation = new URL('./catalog.mjs',import.meta.url);
const meanings = {
  C01:'Authenticated and within limits and approval satisfied when required.',
  C03:'Spent plus amount is at most the budget, with full carry.',
  C04:'Amount plus reserve is at most balance, with full carry.',
  C06:'Amount is at most threshold, or a nonzero vote threshold is met.',
  C07:'The intent is unseen or explicitly cleared.',
  C08:'Allow only when the updated brake is clear. Violation sets the brake and reset clears it in the absence of a violation.',
  C12:'Delegation is active and used plus amount is at most the allowance.',
  C13:'Current time lies in the inclusive delegation interval.',
};

function entry(id){
  const circuit=byId.get(id);
  const raw=bytes(circuit.netlist);
  return {
    id, inputs:circuit.fields.map(([name,bits])=>({name,bits})),
    output:{bits:circuit.nOut,encoding:'boolean authorization'},
    state:circuit.nState?[{name:'brake',bits:1,initial:0}]:[],
    encoding:'unsigned integers, least-significant bit first; monetary inputs use token base units',
    gateCount:circuit.gateCount,
    nand:circuit.gateCount-circuit.nState,latch:circuit.nState,
    netlistKeccak256:execFileSync('cast',['keccak',circuit.netlist],{encoding:'utf8'}).trim(),
    netlistSha256:createHash('sha256').update(raw).digest('hex'),
    semantics:meanings[id],
  };
}

const rehearsalRefs = Object.fromEntries(rules.map((id,index)=>[id,{
  ...byId.get(id),id:String(index+1),processor:'0x00000000000000000000000000000000000000aa',
}]));
const recipe=composite('R02',rehearsalRefs);
const primitives=rules.map(entry);
const composition={
  id:'R02',dependencies:compositionSpecs.R02,inputs:recipe.fields.map(([name,bits])=>({name,bits})),
  output:{bits:1,encoding:'AND of child authorizations'},
  state:[{name:'C08.brake',bits:1,initial:0}],
  flattenedGateCount:recipe.gateCount,
  topLevelNand:recipe.gateCount-compositionSpecs.R02.reduce((n,id)=>n+byId.get(id).gateCount,0),
  topLevelLatch:0,
  mainnetNetlistKeccak256:null,
  mainnetIds:null,
  status:'Recipe frozen. Final REF bytes require confirmed mainnet child IDs.',
};
const topLevelNand=primitives.reduce((sum,c)=>sum+c.nand,composition.topLevelNand);
const topLevelLatch=primitives.reduce((sum,c)=>sum+c.latch,0);
const heldNand=6n,price=100000000000000n,mintFee=660000000000000n,tapeFee=1300000000000000n;
const protocolValue=(nand)=>nand*price+BigInt(topLevelLatch)*price+2n*mintFee+8n*tapeFee;
console.log(JSON.stringify({
  version:1,chainId:196,primitives,composition,originalC01:entry('C01'),
  verification:{kind:'deterministic finite tests',reference:implementation.pathname.split('/').at(-1)+'#reference',commands:['node --test protocol/*.test.mjs','node protocol/rehearse-registration.mjs <local-anvil-port>']},
  fees:{denomination:'native OKB',basis:'observed OrderGuard fees; recheck at approval',heldNand:String(heldNand),topLevelNand,topLevelLatch,additionalNand:String(BigInt(topLevelNand)-heldNand),mintPriceWei:String(price),mintFeeWei:String(mintFee),registrationFeeWei:String(tapeFee),flagshipUsingHoldingsWei:String(protocolValue(BigInt(topLevelNand)-heldNand)),freshForkWei:String(protocolValue(BigInt(topLevelNand)))},
},null,2));
