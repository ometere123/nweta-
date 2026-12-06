// Public, read-only evaluation of the six registered d8 circuits on X Layer mainnet.
// Only eth_call is used: no signing, no state change, no funds. IDs are allowlisted and
// each circuit's on-chain shape and netlist hash are checked against the frozen release
// before its result is returned.
import {createPublicClient,fallback,http,keccak256,parseAbi,type Address,type Hex} from "viem";
import type {Env} from "./env";

export const PROCESSOR="0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355" as Address;
export const DEPLOYER="0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710";
type Field=[string,number];
export type CircuitSpec={id:string;key:string;name:string;nIn:number;nOut:number;nState:number;gateCount:number;netlistKeccak256:Hex;
  fields:Field[];outputs:string[];state:string[];children:string[];registration:Hex;block:number};
const sum32:Field[]=[["used",32],["amount",32],["limit",32]];
export const circuits:CircuitSpec[]=[
  {id:"38",key:"repeat",name:"Duplicate Guard",nIn:2,nOut:1,nState:0,gateCount:6,netlistKeccak256:"0x9979bbb4d3a13f6922fd0354d9d5ec2465f7b9d5e77db27837d66d641ab602de",
    fields:[["seen",1],["cleared",1]],outputs:["allowed"],state:[],children:[],registration:"0xb95acc36e1dec73821241e77c49582c8dd9f3dfd4c7527d898ab80c80afd744e",block:77747024},
  {id:"39",key:"brake",name:"Financial Brake",nIn:2,nOut:1,nState:1,gateCount:10,netlistKeccak256:"0xaf404bd3968d10ff0af71f5c7bbe17b74873f2559a68defa506e121486e27239",
    fields:[["violation",1],["reset",1]],outputs:["allowed"],state:["latched"],children:[],registration:"0x573dbd334c8de8e6c886b1385743f3bf7704c17c7a1b742c9d119fa946dc6a1f",block:77747070},
  {id:"40",key:"sumBlock",name:"Sum-limit block",nIn:26,nOut:2,nState:0,gateCount:116,netlistKeccak256:"0xd0ee174a774bdba98ef20b34f291f1f51764f1730af8d5fc478b6fda2f35b236",
    fields:[["a",8],["y",8],["z",8],["c",1],["q",1]],outputs:["carry","withinLimit"],state:[],children:[],registration:"0x2d984f982b2e441b3c818694f760b2aae95eb5d72e73d90e9db0ea38634f629f",block:77753427},
  {id:"41",key:"sum",name:"Sum-limit wrapper",nIn:96,nOut:1,nState:0,gateCount:469,netlistKeccak256:"0x2d2e25a7835cfd13987267c89310cad244b4aa86280cd245bddd610bf6a62d2c",
    fields:sum32,outputs:["withinLimit"],state:[],children:["40","40","40","40"],registration:"0xdef4eec1499d82e090352245417113231805f47b86e971980036a790dda21819",block:77753601},
  {id:"42",key:"compare",name:"Comparator",nIn:64,nOut:1,nState:0,gateCount:157,netlistKeccak256:"0x695e451bb4772c21e419fb999bd772c2d4dfdcdc1ab0e9cea014e0b11b421f6a",
    fields:[["amount",32],["limit",32]],outputs:["atMostLimit"],state:[],children:[],registration:"0xdd733df6a9388bf1e32cc7a5802abba0170a8a8190fa06d69ff68aca5a2876cc",block:77754478},
  {id:"43",key:"root",name:"Agreement root",nIn:197,nOut:2,nState:1,gateCount:813,netlistKeccak256:"0x0d06cca8a274e112e1da506752a5a390fc9d00886a241b7ed751a2b052d4c5e6",
    fields:[["used",32],["amount",32],["allowance",32],["delegated",1],["now",32],["starts",32],["ends",32],["seen",1],["cleared",1],["violation",1],["reset",1]],
    outputs:["paymentAllowed","brakeAllows"],state:["brakeLatched"],children:["39","40","40","40","40","42","42","38"],registration:"0x6133156f5d78abc1be143281cefb4df2644deae7e35c4d0ef58d94e417f25fd5",block:77754703},
];
const abi=parseAbi(["function circuitInfo(uint256 id) view returns (uint256,uint256,uint256,uint256)","function netlist(uint256 id) view returns (bytes)",
  "function ownerOf(uint256 id) view returns (address)","function eval(uint256 id,bytes inputs) view returns (bytes)",
  "function step(uint256 id,bytes state,bytes inputs) view returns (bytes,bytes)"]);

export function client(env:Env){
  const urls=[env.XLAYER_RPC_URL,"https://rpc.xlayer.tech","https://xlayerrpc.okx.com"].filter((u,i,a):u is string=>Boolean(u)&&/^https:\/\//.test(u as string)&&a.indexOf(u)===i);
  return createPublicClient({transport:fallback(urls.map(u=>http(u,{timeout:15_000,retryCount:1})))});
}
const bytesFor=(bits:number)=>Math.ceil(bits/8);
// Exact byte length and no bits beyond the declared width.
export function checkBits(value:string,bits:number,label:string):Hex{
  if(!/^0x([0-9a-fA-F]{2})*$/.test(value)||(value.length-2)/2!==bytesFor(bits))throw new RangeError(`${label} must be ${bytesFor(bits)} bytes`);
  const last=parseInt(value.slice(-2)||"0",16);
  if(bits%8&&last>>(bits%8))throw new RangeError(`${label} sets bits beyond ${bits}`);
  return value.toLowerCase() as Hex;
}
const verified=new Map<string,number>();
async function attest(env:Env,spec:CircuitSpec){
  if((verified.get(spec.id)??0)>Date.now())return;
  const c=client(env);
  if(await c.getChainId()!==196)throw Error("Wrong network");
  const id=BigInt(spec.id);
  const [info,stored,owner]=await Promise.all([c.readContract({address:PROCESSOR,abi,functionName:"circuitInfo",args:[id]}),
    c.readContract({address:PROCESSOR,abi,functionName:"netlist",args:[id]}),c.readContract({address:PROCESSOR,abi,functionName:"ownerOf",args:[id]})]);
  if(info.map(Number).join()!==[spec.nIn,spec.nOut,spec.nState,spec.gateCount].join()||keccak256(stored)!==spec.netlistKeccak256||owner.toLowerCase()!==DEPLOYER.toLowerCase())
    throw Error("Circuit fingerprint mismatch");
  verified.set(spec.id,Date.now()+300_000);
}
export async function evaluateCircuit(env:Env,id:string,inputs:string,state:string|undefined){
  const spec=circuits.find(c=>c.id===id);
  if(!spec)throw new RangeError("Unknown circuit");
  const input=checkBits(inputs,spec.nIn,"inputs");
  const prior=spec.nState?checkBits(state??"",spec.nState,"state"):undefined;
  await attest(env,spec);
  const c=client(env);
  const block=await c.getBlockNumber();
  const args={address:PROCESSOR,abi,blockNumber:block} as const;
  if(prior){
    const [next,output]=await c.readContract({...args,functionName:"step",args:[BigInt(id),prior,input]});
    return {circuitId:id,block:String(block),inputs:input,state:prior,output,nextState:next,source:"X Layer mainnet eth_call"};
  }
  const output=await c.readContract({...args,functionName:"eval",args:[BigInt(id),input]});
  return {circuitId:id,block:String(block),inputs:input,output,source:"X Layer mainnet eth_call"};
}
