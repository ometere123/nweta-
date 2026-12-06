// The six d8 circuits registered on X Layer mainnet (chain 196), pinned by shape and by the
// Keccak-256 of their on-chain netlist (read from the processor). Evaluation refuses to run a
// circuit whose on-chain identity differs. Read-only eth_call; moves no money.
import {TapeRpc} from './rpc.mjs';
import {keccak256} from './wallet.mjs';

export const PROCESSOR='0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355';
export const USDC='0xB6CEceAB302E2E4948951eE7843FC24E92933061';
export const REGISTERED=Object.freeze({
  38:{name:'Duplicate guard',nIn:2,nOut:1,nState:0,gateCount:6,netlistKeccak:'0x9979bbb4d3a13f6922fd0354d9d5ec2465f7b9d5e77db27837d66d641ab602de'},
  39:{name:'Financial brake',nIn:2,nOut:1,nState:1,gateCount:10,netlistKeccak:'0xaf404bd3968d10ff0af71f5c7bbe17b74873f2559a68defa506e121486e27239'},
  40:{name:'Reusable sum block',nIn:26,nOut:2,nState:0,gateCount:116,netlistKeccak:'0xd0ee174a774bdba98ef20b34f291f1f51764f1730af8d5fc478b6fda2f35b236'},
  41:{name:'Full-width sum wrapper',nIn:96,nOut:1,nState:0,gateCount:469,netlistKeccak:'0x2d2e25a7835cfd13987267c89310cad244b4aa86280cd245bddd610bf6a62d2c'},
  42:{name:'Comparator',nIn:64,nOut:1,nState:0,gateCount:157,netlistKeccak:'0x695e451bb4772c21e419fb999bd772c2d4dfdcdc1ab0e9cea014e0b11b421f6a'},
  43:{name:'Flagship agreement root',nIn:197,nOut:2,nState:1,gateCount:813,netlistKeccak:'0x0d06cca8a274e112e1da506752a5a390fc9d00886a241b7ed751a2b052d4c5e6'},
});

export function listRegistered(){
  return {chainId:196,processor:PROCESSOR,usdc:USDC,circuits:Object.entries(REGISTERED).map(([id,c])=>({id:Number(id),...c}))};
}

/** Verify a registered circuit's identity at one pinned block, then evaluate it. */
export async function evaluateRegistered(id,inputs,state,{rpcUrl='https://rpc.xlayer.tech'}={}){
  const expected=REGISTERED[Number(id)];
  if(!expected)throw Error('Only registered circuits 38-43 can be evaluated');
  const rpc=new TapeRpc(rpcUrl);const block=await rpc.pin();
  const m=await rpc.metadata(PROCESSOR,Number(id),block);
  for(const k of ['nIn','nOut','nState','gateCount'])if(m[k]!==expected[k])throw Error(`Circuit ${id} ${k} differs from the pinned registration`);
  if('0x'+keccak256(Buffer.from(m.netlist.slice(2),'hex')).toString('hex')!==expected.netlistKeccak)throw Error(`Circuit ${id} netlist differs from the pinned registration`);
  const prior=expected.nState?(state??'0x00'):'0x';
  const r=await rpc.run(PROCESSOR,Number(id),m,inputs,prior,block);
  return {circuitId:Number(id),name:expected.name,block:Number(BigInt(block)),processor:PROCESSOR,inputs,prior,output:r.output,nextState:r.state,source:'X Layer mainnet eth_call (read-only)'};
}
