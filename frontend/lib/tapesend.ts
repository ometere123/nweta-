// TapeSend notifications for Nweta: public TAP-10 messages sent as circuit 43's DeWEB container.
// Shared by the browser inbox and the protocol scripts (Node type stripping). Erasable TypeScript only.
// TapeSend is messaging only. Nothing here authorizes, settles or signs a payment.
import {createPublicClient,decodeAbiParameters,encodePacked,hexToString,http,keccak256,parseAbi,stringToHex,type Hex,type PublicClient} from "viem";

export const TAPESEND={
  chainId:196,
  hub:"0xe61A9C7213a6Aa616C246a2B569e555B417b25ee",
  // Owner trust decision of 2026-12-07: the implementation installed at block 76218561 by the hub owner.
  // It is not listed by the official TapeKit source and has no published reproducible build.
  acceptedImplementation:"0xf6b86f44bd039bacc8d3670971d556202d579261",
  acceptedCodeHash:"0x3857c713f83a7659641fffa2e5f10d1e43962954115773d49b01eb815f524b9e",
  implementationSlot:"0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc",
  processor:"0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355",
  circuitId:43n,
  container:"0x2a9dfb568641B6Ae29957571D4450b2faC0928E9", // circuit 43's opened DeWEB container: the sender
  account:"0xa10Ee1fDCB412e5e5B65C79644A1FAA248E741e2", // the agreement: its endpoint is the public inbox
  sentTopic:"0xd75bb8082dd3ae8bb88682115ee1412a8e8051cc81d0e4c01dc3b06c0cf61020",
  maxPayload:16_000,
  rpcs:["https://rpc.xlayer.tech","https://xlayer.drpc.org"],
} as const;

export const hubAbi=parseAbi([
  "function send(address circuits,uint256 tokenId,bytes32 to,bytes32 ref,bytes payload) returns (uint256)",
  "function inboxCount(bytes32 to) view returns (uint256)",
  "function inboxPage(bytes32 to,uint256 start,uint256 n) view returns ((address from,uint56 blockNumber,uint40 timestamp,bytes32 digest)[])",
  "function outboxCount(address from) view returns (uint256)",
  "function endpointOf(address container) view returns (bytes32)",
  "function accountOf(address circuits,uint256 tokenId) view returns (address)",
]);

const ZERO_REF=("0x"+"0".repeat(64)) as Hex;
const lower=(a:string)=>a.toLowerCase();

/** TAP-10 endpoint: uint32(0) ‖ uint64(chainId) ‖ address. */
export function endpointOf(address:string,chainId:number=TAPESEND.chainId):Hex{
  if(!/^0x[0-9a-fA-F]{40}$/.test(address)||/^0x0{40}$/.test(address))throw Error("Endpoint needs a non-zero address");
  return ("0x"+((BigInt(chainId)<<160n)|BigInt(address)).toString(16).padStart(64,"0")) as Hex;
}

export type Notice={subject:string;body:string};
/** TAP-10 §5.2 public message: "TS", format 2, kind 0, then the §6 content JSON. Deterministic (no ts) so digests deduplicate. */
export function encodePublic(m:Notice):Hex{
  const json=JSON.stringify({v:1,kind:"message",subject:m.subject,body:m.body});
  const payload=("0x54530200"+stringToHex(json).slice(2)) as Hex;
  if((payload.length-2)/2>TAPESEND.maxPayload)throw Error("Payload too large");
  return payload;
}
export function decodePublic(payload:Hex):Notice|null{
  if(!lower(payload).startsWith("0x54530200"))return null; // sealed (encrypted) or unknown: not shown as text
  try{
    const v=JSON.parse(hexToString(("0x"+payload.slice(10)) as Hex));
    if(v?.v!==1||v.kind!=="message"||typeof v.body!=="string")return null;
    return {subject:typeof v.subject==="string"?v.subject.slice(0,200):"",body:v.body.slice(0,4000)};
  }catch{return null;}
}
/** The hub's digest: keccak256(ref ‖ keccak256(payload)). */
export const digestOf=(payload:Hex,ref:Hex=ZERO_REF)=>keccak256(encodePacked(["bytes32","bytes32"],[ref,keccak256(payload)]));

// ---- notifications from indexed Proof events (no new financial transactions) ----
export type IndexedEvent={kind:string;txHash:string;logIndex:number;blockNumber:number;paid?:boolean;amount?:string;brakeAfter?:boolean;proofs?:{output:string}[];detail?:Record<string,unknown>};
export type Notification=Notice&{category:"refusal"|"approval-required"|"brake"|"agreement"|"receipt";key:string;txHash:string;blockNumber:number};
const usdc=(micro?:string)=>micro===undefined?"":(Number(BigInt(micro))/1e6).toFixed(2)+" USDC";
const short=(a:string)=>a.slice(0,6)+"…"+a.slice(-4);

/** Public text only: event kind, amount already public on chain, and the transaction. No names, notes, payees or terms. */
export function notificationFor(e:IndexedEvent,prior:IndexedEvent[]=[]):Notification|null{
  const ref=`Transaction ${e.txHash} (block ${e.blockNumber}). Verify it on X Layer; this message is a notice, not an authorization.`;
  const key=`nweta/1/${lower(e.txHash)}/${e.logIndex}`;
  const base={key,txHash:e.txHash,blockNumber:e.blockNumber};
  const tail=`\n\n${ref}\nAgreement ${TAPESEND.account}\nNotice ${key}`;
  if(e.kind==="accepted")return {...base,category:"agreement",subject:"Agreement accepted",body:"The agent accepted the agreement terms with its own key. It may now act within them."+tail};
  if(e.kind==="revoked")return {...base,category:"agreement",subject:"Agent authority revoked",body:"The agent's authority under this agreement has ended. The account stays open until the owner closes it."+tail};
  if(e.kind==="brakeReset")return {...base,category:"brake",subject:"Financial brake reset",body:"The owner reset the financial brake. Payments within the terms can be evaluated again."+tail};
  if(e.kind==="approved")return null; // the approval itself is reported with the payment it unlocked
  if(e.kind!=="decision")return null;
  if(e.paid)return {...base,category:"receipt",subject:`Payment of ${usdc(e.amount)} verified`,body:`TapeOut circuit 43 allowed a payment of ${usdc(e.amount)} and the account transferred it. The decision can be replayed from its proof.`+tail};
  const latchedBefore=(()=>{for(const p of prior.slice().reverse()){if(p.kind==="brakeReset")return false;if(p.kind==="decision"&&p.brakeAfter)return true;}return false;})();
  if(e.brakeAfter&&!latchedBefore)return {...base,category:"brake",subject:`Refused ${usdc(e.amount)}: financial brake activated`,body:`A payment of ${usdc(e.amount)} broke the agreement terms. It was refused and the financial brake latched; nothing moves until the owner resets it.`+tail};
  const approvalGate=e.proofs?.[2]?.output==="0x00"&&!e.brakeAfter;
  if(approvalGate)return {...base,category:"approval-required",subject:`Approval required for ${usdc(e.amount)}`,body:`A payment of ${usdc(e.amount)} is above the approval threshold. It was refused until the human approver signs this exact payment.`+tail};
  return {...base,category:"refusal",subject:`Payment of ${usdc(e.amount)} refused`,body:`A payment of ${usdc(e.amount)} was refused${latchedBefore?" because the financial brake is latched":""}.`+tail};
}
/** Events oldest first. */
export function notificationsFor(events:IndexedEvent[]):Notification[]{
  const sorted=[...events].sort((a,b)=>a.blockNumber-b.blockNumber||a.logIndex-b.logIndex);
  return sorted.map((e,i)=>notificationFor(e,sorted.slice(0,i))).filter((n):n is Notification=>n!==null);
}

// ---- implementation gate ----
export type GateReport={rpc:string;block:string;implementation:string;codeHash:string};
export type Gate={ok:boolean;reason?:string;reports:GateReport[]};
const client=(url:string)=>createPublicClient({transport:http(url,{retryCount:1,timeout:15_000})}) as PublicClient;
/** TapeSend is enabled only while at least two independent operators report the pinned implementation and runtime code hash. */
export async function checkGate(rpcs:readonly string[]=TAPESEND.rpcs):Promise<Gate>{
  if(new Set(rpcs.map(u=>new URL(u).hostname)).size<2)return {ok:false,reason:"Two independent RPC operators are required",reports:[]};
  const reports:GateReport[]=[];
  try{
    for(const url of rpcs){
      const c=client(url);
      const block=await c.getBlockNumber()-2n;
      const slot=await c.getStorageAt({address:TAPESEND.hub,slot:TAPESEND.implementationSlot,blockNumber:block});
      const implementation=("0x"+(slot??"0x").slice(-40)) as Hex;
      const code=await c.getCode({address:implementation,blockNumber:block});
      reports.push({rpc:url,block:String(block),implementation,codeHash:code?keccak256(code):"0x"});
    }
  }catch(e){return {ok:false,reason:"Implementation check failed: "+(e as Error).message.split("\n")[0],reports};}
  const bad=reports.find(r=>lower(r.implementation)!==lower(TAPESEND.acceptedImplementation)||r.codeHash!==TAPESEND.acceptedCodeHash);
  return bad?{ok:false,reason:`TapeSend disabled: ${bad.rpc} reports implementation ${bad.implementation} with code hash ${bad.codeHash}`,reports}:{ok:true,reports};
}

// ---- inbox ----
/** Raw hub entries (sender, block, time, stored digest) for an endpoint, all pages. */
export async function inboxEntries(rpc:string,to:Hex=endpointOf(TAPESEND.account),hub:string=TAPESEND.hub){
  const c=client(rpc);
  const count=await c.readContract({address:hub as Hex,abi:hubAbi,functionName:"inboxCount",args:[to]});
  const all:{from:string;blockNumber:bigint;timestamp:number;digest:Hex}[]=[];
  for(let start=0n;start<count;start+=200n)all.push(...await c.readContract({address:hub as Hex,abi:hubAbi,functionName:"inboxPage",args:[to,start,200n]}) as never[]);
  return all;
}
export type InboxMessage={index:number;from:string;fromNweta:boolean;blockNumber:number;timestamp:number;digest:Hex;payload:Hex|null;verified:boolean;kind:"public"|"sealed"|"unknown";notice:Notice|null;txHash:string|null};
/** Reads an endpoint's inbox and checks every payload against the hub's stored digest. */
export async function readInbox(rpc:string,to:Hex=endpointOf(TAPESEND.account),hub:string=TAPESEND.hub):Promise<InboxMessage[]>{
  const c=client(rpc);
  const count=Number(await c.readContract({address:hub as Hex,abi:hubAbi,functionName:"inboxCount",args:[to]}));
  if(!count)return [];
  const page=await c.readContract({address:hub as Hex,abi:hubAbi,functionName:"inboxPage",args:[to,0n,BigInt(Math.min(count,200))]});
  const out:InboxMessage[]=[];
  for(const [index,e] of page.entries()){
    const logs=await c.request({method:"eth_getLogs",params:[{address:hub as Hex,fromBlock:("0x"+e.blockNumber.toString(16)) as Hex,toBlock:("0x"+e.blockNumber.toString(16)) as Hex,topics:[TAPESEND.sentTopic as Hex,to,("0x"+"0".repeat(24)+e.from.slice(2).toLowerCase()) as Hex]}]}) as {data:Hex;topics:Hex[];transactionHash:string}[];
    let payload:Hex|null=null,txHash:string|null=null,ref:Hex=ZERO_REF;
    for(const l of logs){
      const [inboxIndex,,p]=decodeAbiParameters([{type:"uint256"},{type:"uint256"},{type:"bytes"}],l.data);
      if(Number(inboxIndex)===index){payload=p;txHash=l.transactionHash;ref=l.topics[3]??ZERO_REF;break;}
    }
    const verified=payload!==null&&digestOf(payload,ref)===e.digest;
    const head=payload?lower(payload).slice(0,10):"";
    out.push({index,from:e.from,fromNweta:lower(e.from)===lower(TAPESEND.container),blockNumber:Number(e.blockNumber),timestamp:Number(e.timestamp),digest:e.digest,payload,verified,
      kind:head==="0x54530200"?"public":head==="0x54530201"?"sealed":"unknown",notice:verified&&payload?decodePublic(payload):null,txHash});
  }
  return out;
}
export const senderLabel=(m:Pick<InboxMessage,"from"|"fromNweta">)=>m.fromNweta?`Nweta (circuit 43 container ${short(m.from)})`:`Unrecognized sender ${short(m.from)}`;
