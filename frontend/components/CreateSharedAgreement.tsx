"use client";

import {useState,type FormEvent} from "react";
import {
  createWalletClient,custom,encodeDeployData,isAddress,keccak256,parseAbi,stringToHex,zeroAddress,
  type Address,type EIP1193Provider,type Hex,
} from "viem";
import {chain,client} from "../lib/chain";
import artifact from "../lib/shared-account-bytecode.json";

export const agreementAsset="0xB6CEceAB302E2E4948951eE7843FC24E92933061";
export const orderGuard="0x57f319cf056f72f48cf1dbb670f2a3db007aa355";
const constructorAbi=parseAbi([
  "constructor(address owner,address agent,address approver,address token,(uint32 budget,uint32 cap,uint32 reserve,uint32 approvalThreshold,uint32 allowance,uint32 starts,uint32 ends) config,bytes32 task,address recipient,address[5] circuits)",
]);
const descriptorAbi=parseAbi(["function processor() view returns(address)","function verify() view"]);
const configuredDescriptors=[
  process.env.NEXT_PUBLIC_SHARED_SUM_DESCRIPTOR??"",
  process.env.NEXT_PUBLIC_SHARED_COMPARE_DESCRIPTOR??"",
  process.env.NEXT_PUBLIC_SHARED_ROOT_DESCRIPTOR??"",
];
export const sharedCreationConfigured=configuredDescriptors.every(value=>isAddress(value)&&value!==zeroAddress);
export function matchesSharedDescriptors(values:readonly Address[]){
  return sharedCreationConfigured&&configuredDescriptors.every((value,i)=>value.toLowerCase()===values[i].toLowerCase());
}
export function isSharedAccountRuntime(code:Hex|undefined){
  if(!code||code.length!==artifact.runtime.length)return false;
  let start=0;
  for(const range of artifact.immutableRanges){
    const offset=2+range.start*2;
    if(code.slice(start,offset)!==artifact.runtime.slice(start,offset))return false;
    start=offset+range.length*2;
  }
  return code.slice(start)===artifact.runtime.slice(start);
}

export function amountUnits(value:string,allowZero=false){
  if(!/^(0|[1-9]\d{0,3})(\.\d{1,6})?$/.test(value))throw Error("Enter an exact USDC amount with up to six decimals");
  const [whole,fraction=""]=value.split(".");
  const amount=BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,"0"));
  if(amount>0xffffffffn||(!allowZero&&amount===0n))throw Error("Amount is outside the exact supported range");
  return Number(amount);
}

export function CreateSharedAgreement({signer,provider,onCreated}:{
  signer:Address;provider:EIP1193Provider;onCreated:(address:Address)=>Promise<void>;
}){
  const [error,setError]=useState("");
  const [pending,setPending]=useState(false);
  const [submitted,setSubmitted]=useState<Hex>();
  const [draft,setDraft]=useState<readonly [Address,Address,Address,Address,
    {budget:number;cap:number;reserve:number;approvalThreshold:number;allowance:number;starts:number;ends:number},
    Hex,Address,readonly [Address,Address,Address,Address,Address]]>();
  async function review(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    setDraft(undefined);setError("");setPending(true);
    const values=new FormData(event.currentTarget);
    try{
      if(!sharedCreationConfigured||await client.getChainId()!==196)throw Error("Reviewed X Layer descriptors are required");
      const agent=String(values.get("agent")),approver=String(values.get("approver")),recipient=String(values.get("recipient"));
      if(!isAddress(agent)||!isAddress(approver)||!isAddress(recipient)||
         [agent,approver,recipient].includes(zeroAddress)||
         new Set([signer,agent,approver].map(value=>value.toLowerCase())).size!==3)
        throw Error("Enter distinct owner, agent and approver addresses and a valid recipient");
      const task=String(values.get("task")).trim();
      const duration=Number(values.get("days"));
      if(!task||!Number.isInteger(duration)||duration<1||duration>365)throw Error("Choose a task and an agreement term from 1 to 365 days");
      const now=Number((await client.getBlock()).timestamp);
      const config={
        budget:amountUnits(String(values.get("budget"))),cap:amountUnits(String(values.get("cap"))),
        reserve:amountUnits(String(values.get("reserve")),true),approvalThreshold:amountUnits(String(values.get("threshold")),true),
        allowance:amountUnits(String(values.get("allowance"))),starts:now,ends:now+duration*86400,
      };
      if(config.cap>config.budget||config.cap+config.reserve>0xffffffff)throw Error("Review the payment cap, budget and reserve");
      const [sum,compare,root]=configuredDescriptors as Address[];
      await Promise.all([sum,compare,root].map(async address=>{
        const processor=await client.readContract({address,abi:descriptorAbi,functionName:"processor"});
        if(processor.toLowerCase()!==orderGuard)throw Error("Descriptor is not from the reviewed OrderGuard processor");
        await client.readContract({address,abi:descriptorAbi,functionName:"verify"});
      }));
      setDraft([signer,agent,approver,agreementAsset,config,keccak256(stringToHex(task)),recipient,[sum,sum,compare,zeroAddress,root]]);
    }catch(cause){setError(cause instanceof Error?cause.message.split("\n")[0]:"Terms could not be reviewed");}
    finally{setPending(false);}
  }
  async function create(){
    if(!draft||submitted)return;
    setError("");setPending(true);
    try{
      const wallet=createWalletClient({account:signer,chain,transport:custom(provider)});
      if(await wallet.getChainId()!==196)throw Error("Switch your wallet to X Layer");
      const [current]=await wallet.getAddresses();
      if(current?.toLowerCase()!==signer.toLowerCase())throw Error("Reconnect the owner wallet before creating an agreement");
      const data=encodeDeployData({abi:constructorAbi,bytecode:artifact.creation as Hex,args:draft});
      const estimate=await client.estimateGas({account:signer,data});
      const gas=(estimate*120n+99n)/100n;
      if(gas>(await client.getBlock()).gasLimit)throw Error("Deployment exceeds the block gas limit");
      const hash=await wallet.sendTransaction({data,gas});
      setSubmitted(hash);
      const receipt=await client.waitForTransactionReceipt({hash});
      if(receipt.status!=="success"||!receipt.contractAddress){setSubmitted(undefined);throw Error("Agreement creation reverted");}
      await onCreated(receipt.contractAddress);
    }catch(cause){setError(cause instanceof Error?cause.message.split("\n")[0]:"Creation could not be confirmed");}
    finally{setPending(false);}
  }
  if(!sharedCreationConfigured)return null;
  return <section aria-labelledby="create-agreement-heading">
    <h2 id="create-agreement-heading">Create a protected agreement</h2>
    <p>The owner deploys a fixed-term USDC account using the reviewed circuits. The agent must accept the terms before spending. The owner can close the account after expiry.</p>
    <form onSubmit={review} onChange={()=>setDraft(undefined)}>
      <fieldset disabled={pending||Boolean(submitted)}>
        <legend>Participants and policy</legend>
        <label>Agent wallet<input name="agent" required spellCheck={false}/></label>
        <label>Trusted approver wallet<input name="approver" required spellCheck={false}/></label>
        <label>Agent payout recipient<input name="recipient" required spellCheck={false}/></label>
        <label>Task label<input name="task" required maxLength={100}/></label>
        <label>Term in days<input name="days" type="number" min={1} max={365} defaultValue={7} required/></label>
        <label>Daily budget in USDC<input name="budget" inputMode="decimal" required/></label>
        <label>Payment cap in USDC<input name="cap" inputMode="decimal" required/></label>
        <label>Reserve in USDC<input name="reserve" inputMode="decimal" defaultValue="0" required/></label>
        <label>Approval threshold in USDC<input name="threshold" inputMode="decimal" required/></label>
        <label>Total agent allowance in USDC<input name="allowance" inputMode="decimal" required/></label>
        <button type="submit">Review agreement</button>
      </fieldset>
    </form>
    {draft&&<div className="callout break">
      <p>Owner {draft[0]}. Agent {draft[1]}. Approver {draft[2]}. Recipient {draft[6]}.</p>
      <p>Task fingerprint {draft[5]}. Expiry {new Date(draft[4].ends*1000).toISOString()}.</p>
      <p>Daily budget {draft[4].budget/1000000} USDC. Payment cap {draft[4].cap/1000000} USDC. Reserve {draft[4].reserve/1000000} USDC.
        Approval threshold {draft[4].approvalThreshold/1000000} USDC. Agent allowance {draft[4].allowance/1000000} USDC.</p>
      <button type="button" disabled={pending||Boolean(submitted)} onClick={()=>void create()}>Confirm account creation</button>
    </div>}
    {submitted&&<p className="break">Creation transaction {submitted}</p>}
    <p role="status">{error}</p>
  </section>;
}
