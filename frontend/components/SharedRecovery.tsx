"use client";

import {useState} from "react";
import {createWalletClient, custom, isAddress, parseAbi, zeroAddress, type Address, type EIP1193Provider} from "viem";
import {chain,client} from "../lib/chain";

const abi=parseAbi([
  "function owner() view returns (address)",
  "function recoveryGuardians(address account) view returns (bool)",
  "function recoveryThreshold() view returns (uint8)",
  "function recovery() view returns (address newOwner,address newApprover,uint64 ready,uint64 expires,uint8 approvals)",
  "function recoveryId() view returns (uint256)",
  "function configureRecoveryGuardians(address[] signers,uint8 required)",
  "function scheduleRecovery(address replacement,address replacementApprover)",
  "function approveRecovery(uint256 expectedId)",
  "function cancelRecovery()",
  "function executeRecovery()",
]);

async function readRecovery(address: Address, signer: Address) {
  const block=await client.getBlock();
  const request={address,abi,blockNumber:block.number};
  const [owner,guardian,threshold,id,terms]=await Promise.all([
    client.readContract({...request,functionName:"owner"}),
    client.readContract({...request,functionName:"recoveryGuardians",args:[signer]}),
    client.readContract({...request,functionName:"recoveryThreshold"}),
    client.readContract({...request,functionName:"recoveryId"}),
    client.readContract({...request,functionName:"recovery"}),
  ]);
  return {owner:owner.toLowerCase()===signer.toLowerCase(),guardian,threshold,id,terms,time:block.timestamp};
}

export function SharedRecovery({address,signer,provider,onRotation}:{
  address:Address; signer:Address; provider:EIP1193Provider; onRotation:()=>Promise<void>;
}) {
  const [status,setStatus]=useState<Awaited<ReturnType<typeof readRecovery>>>();
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [list,setList]=useState("");
  const [required,setRequired]=useState("2");
  const [replacement,setReplacement]=useState("");
  const [approver,setApprover]=useState("");
  const [nextOwner,nextApprover,ready,expires,votes]=status?.terms??[zeroAddress,zeroAddress,0n,0n,0];
  const active=Boolean(status&&nextOwner!==zeroAddress&&expires>=status.time);
  const canFinalize=Boolean(status&&active&&ready!==0n&&status.time>=ready);

  async function run(action:()=>Promise<void>){
    setMessage("");
    setBusy(true);
    try{await action();}
    catch(error){setMessage(error instanceof Error?error.message.split("\n")[0]:"Recovery request failed");}
    finally{setBusy(false);}
  }
  async function submit(operation:"configure"|"propose"|"vote"|"cancel"|"finalize"){
    if(!status||await client.getChainId()!==196)throw Error("Read the recovery status on X Layer first");
    const wallet=createWalletClient({account:signer,chain,transport:custom(provider)});
    if(await wallet.getChainId()!==196)throw Error("Switch your wallet to X Layer");
    const tx={address,abi,account:signer} as const;
    let hash;
    if(operation==="configure"){
      const guardians=list.trim().split(/\s+/);
      const threshold=Number(required);
      if(guardians.length>8||!guardians.every(value=>isAddress(value)&&value!==zeroAddress)||
         new Set(guardians.map(value=>value.toLowerCase())).size!==guardians.length||
         !Number.isInteger(threshold)||threshold<1||threshold>guardians.length)
        throw Error("Enter distinct guardian addresses and a valid quorum");
      const {request}=await client.simulateContract({...tx,functionName:"configureRecoveryGuardians",args:[guardians as Address[],threshold]});
      hash=await wallet.writeContract(request);
    }else if(operation==="propose"){
      if(!isAddress(replacement)||!isAddress(approver))throw Error("Enter valid replacement addresses");
      const {request}=await client.simulateContract({...tx,functionName:"scheduleRecovery",args:[replacement,approver]});
      hash=await wallet.writeContract(request);
    }else if(operation==="vote"){
      const {request}=await client.simulateContract({...tx,functionName:"approveRecovery",args:[status.id]});
      hash=await wallet.writeContract(request);
    }else{
      const latest=await readRecovery(address,signer);
      if(latest.id!==status.id)throw Error("The recovery proposal changed. Refresh and review its terms");
      const {request}=await client.simulateContract({...tx,functionName:operation==="cancel"?"cancelRecovery":"executeRecovery"});
      hash=await wallet.writeContract(request);
    }
    setMessage("Waiting for X Layer confirmation.");
    const receipt=await client.waitForTransactionReceipt({hash});
    if(receipt.status!=="success")throw Error("The recovery transaction reverted");
    setStatus(await readRecovery(address,signer));
    if(operation==="finalize")await onRotation();
    setMessage("Recovery transaction confirmed.");
  }
  const button=(label:string,operation:Parameters<typeof submit>[0])=>
    <button disabled={busy} onClick={()=>void run(()=>submit(operation))}>{label}</button>;
  return <section aria-labelledby="shared-recovery">
    <h2 id="shared-recovery">Account recovery</h2>
    <p>Independent guardians can replace an unavailable owner and approver. The 24-hour delay starts when quorum is reached. Recovery revokes existing agent authority and invalidates old approvals.</p>
    <button disabled={busy} onClick={()=>void run(async()=>setStatus(await readRecovery(address,signer)))}>Read recovery status</button>
    {status&&<p>Guardian quorum {status.threshold===0?"is not configured":`requires ${status.threshold} votes`}.</p>}
    {status?.owner&&!active&&<>
      <label>Guardian addresses, separated by spaces<textarea value={list} onChange={event=>setList(event.target.value)} /></label>
      <label>Required guardian votes<input value={required} inputMode="numeric" onChange={event=>setRequired(event.target.value)} /></label>
      {button("Review guardian configuration in wallet","configure")}
    </>}
    {status?.guardian&&!active&&<>
      <label>Replacement owner<input value={replacement} onChange={event=>setReplacement(event.target.value)} /></label>
      <label>Replacement trusted approver<input value={approver} onChange={event=>setApprover(event.target.value)} /></label>
      {button("Propose these replacements","propose")}
    </>}
    {status&&active&&<>
      <h3>Recovery proposal {status.id.toString()}</h3>
      <dl className="break">
        <dt>Proposed owner</dt><dd>{nextOwner}</dd>
        <dt>Proposed approver</dt><dd>{nextApprover}</dd>
        <dt>Votes received</dt><dd>{votes}</dd>
        <dt>Earliest execution</dt><dd>{ready===0n?"Waiting for quorum":new Date(Number(ready)*1000).toISOString()}</dd>
        <dt>Expiry</dt><dd>{new Date(Number(expires)*1000).toISOString()}</dd>
      </dl>
      {status.guardian&&button("Vote for these replacements","vote")}
      {status.owner&&button("Cancel this proposal","cancel")}
      {canFinalize&&button("Execute this recovery","finalize")}
    </>}
    <p role="status">{message}</p>
  </section>;
}
