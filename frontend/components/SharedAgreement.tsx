"use client";

import {useState} from "react";
import {
  createWalletClient, custom, decodeEventLog, formatUnits, isAddress, parseAbi,
  type Address, type EIP1193Provider, type Hex,
} from "viem";
import {chain, client} from "../lib/chain";
import {CreateSharedAgreement,amountUnits,isSharedAccountRuntime,matchesSharedDescriptors,sharedCreationConfigured} from "./CreateSharedAgreement";
import {SharedRecovery} from "./SharedRecovery";
import {SignerPicker} from "./wallet/Wallets";

const abi = parseAbi([
  "function sharedArithmetic() view returns (bool)",
  "function budgetCircuit() view returns(address)",
  "function quorumCircuit() view returns(address)",
  "function compositeCircuit() view returns(address)",
  "function owner() view returns (address)",
  "function agent() view returns (address)",
  "function approver() view returns (address)",
  "function asset() view returns (address)",
  "function terms() view returns (bytes32)",
  "function taskScope() view returns (bytes32)",
  "function agentRecipient() view returns (address)",
  "function config() view returns (uint32 budget, uint32 cap, uint32 reserve, uint32 approvalThreshold, uint32 allowance, uint32 starts, uint32 ends)",
  "function accepted() view returns (bool)",
  "function revoked() view returns (bool)",
  "function closed() view returns (bool)",
  "function close()",
  "function recoverLateDeposit()",
  "function nonceFor(address actor) view returns (uint64)",
  "function accept(bytes32 expected)",
  "function revoke()",
  "function digest((address recipient,uint32 amount,uint64 nonce,uint64 deadline,bytes32 task) p,address actor) view returns (bytes32)",
  "function approve((address recipient,uint32 amount,uint64 nonce,uint64 deadline,bytes32 task) p,address actor)",
  "function revokeApproval(bytes32 digest)",
  "function execute((address recipient,uint32 amount,uint64 nonce,uint64 deadline,bytes32 task) p) returns (bool paid)",
  "event PaymentDecision(bytes32 indexed digest,address indexed actor,address indexed recipient,uint32 amount,bool paid)",
]);
const usdc = "0xB6CEceAB302E2E4948951eE7843FC24E92933061";
const configured = process.env.NEXT_PUBLIC_SHARED_POLICY_ACCOUNT || "";
const enabled = process.env.NEXT_PUBLIC_LIVE_ENABLED === "true";
const fundingAbi=parseAbi(["function transfer(address to,uint256 amount) returns(bool)","function balanceOf(address account) view returns(uint256)","event Transfer(address indexed from,address indexed to,uint256 value)"]);
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

async function loadAgreement(address: Address) {
  if (await client.getChainId() !== 196) throw Error("The agreement requires X Layer chain 196");
  const blockNumber = await client.getBlockNumber();
  if(!isSharedAccountRuntime(await client.getCode({address,blockNumber})))throw Error("Account runtime does not match the reviewed deployment");
  async function read<T extends "sharedArithmetic"|"owner"|"agent"|"approver"|"asset"|"terms"|"taskScope"|"agentRecipient"|"config"|"accepted"|"revoked"|"closed"|"budgetCircuit"|"quorumCircuit"|"compositeCircuit">(functionName: T) {
    return client.readContract({address, abi, functionName, blockNumber});
  }
  const [shared, asset, owner, agent, approver, terms, task, recipient, config, accepted, revoked,closed,balance] = await Promise.all([
    read("sharedArithmetic"), read("asset"), read("owner"), read("agent"), read("approver"),
    read("terms"), read("taskScope"), read("agentRecipient"), read("config"), read("accepted"), read("revoked"),read("closed"),
    client.readContract({address:usdc,abi:fundingAbi,functionName:"balanceOf",args:[address],blockNumber}),
  ]);
  if (!shared || !same(asset, usdc)) throw Error("The configured account does not match the expected shared USDC agreement");
  if(!same(address,configured)&&!matchesSharedDescriptors(await Promise.all([
    read("budgetCircuit"),read("quorumCircuit"),read("compositeCircuit"),
  ])))throw Error("Account descriptors are outside this application's reviewed configuration");
  return {owner, agent, approver, terms, task, recipient, config, accepted, revoked,closed,balance};
}

type Agreement = Awaited<ReturnType<typeof loadAgreement>>;
type Intent = {recipient: Address; amount: number; nonce: bigint; deadline: bigint; task: Hex};
type SpeechInput = {
  lang:string;
  onresult:((event:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;
  onerror:(()=>void)|null;
  onend:(()=>void)|null;
  start():void;
};

export function SharedAgreement() {
  const [agreement, setAgreement] = useState<Agreement>();
  const [signer, setSigner] = useState<Address>();
  const [provider, setProvider] = useState<EIP1193Provider>();
  const [amount, setAmount] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<{intent: Intent; paid: boolean; terms: Hex; actor: Address}>();
  const [approvalText,setApprovalText]=useState("");
  const [approval,setApproval]=useState<{intent:Intent;actor:Address;digest:Hex}>();
  const [hash, setHash] = useState<Hex>();
  const [address,setAddress]=useState<Address|undefined>(isAddress(configured)?configured:undefined);
  const [lookup,setLookup]=useState(configured);
  const [funding,setFunding]=useState("");
  const [fundingReview,setFundingReview]=useState<number>();
  const [showLookup,setShowLookup]=useState(false);
  const [instruction,setInstruction]=useState("");
  const [listening,setListening]=useState(false);

  function listen(){
    const browser=window as Window&{SpeechRecognition?:new()=>SpeechInput;webkitSpeechRecognition?:new()=>SpeechInput};
    const Recognition=browser.SpeechRecognition??browser.webkitSpeechRecognition;
    if(!Recognition)throw Error("Speech input is unavailable in this browser. Type the instruction instead.");
    const recognition=new Recognition();
    recognition.lang="en";
    recognition.onresult=event=>{setInstruction(event.results[0][0].transcript);setReview(undefined);};
    recognition.onerror=()=>setNotice("No instruction was transcribed. Try again or type instead.");
    recognition.onend=()=>setListening(false);
    recognition.start();
    setListening(true);
  }

  async function open(target:string){
    if(!isAddress(target))throw Error("Enter a valid agreement account address");
    const loaded=await loadAgreement(target);
    setAddress(target);setLookup(target);setAgreement(loaded);setReview(undefined);setApproval(undefined);
    setFundingReview(undefined);setHash(undefined);
  }

  async function action(run: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    try { await run(); }
    catch (error) { setNotice(error instanceof Error ? error.message.split("\n")[0] : "The request failed"); }
    finally { setBusy(false); }
  }
  // Privy embedded or linked wallet, or an injected wallet; the picker returns a provider on chain 196.
  function connect(account: Address, wallet: EIP1193Provider) {
    if (!account || !isAddress(account)) throw Error("The wallet did not return an account");
    setProvider(wallet);
    setSigner(account);
    setReview(undefined);
  }
  async function prepare() {
    if (!address || !signer || !agreement) return;
    setReview(undefined);
    const units = amountUnits(amount);
    const block = await client.getBlock();
    const nonce = await client.readContract({address, abi, functionName:"nonceFor", args:[signer], blockNumber:block.number});
    const intent = {recipient:agreement.recipient, amount:Number(units), nonce, deadline:block.timestamp + 300n, task:agreement.task};
    const simulation = await client.simulateContract({address, abi, functionName:"execute", args:[intent], account:signer});
    setReview({intent, paid:simulation.result, terms:agreement.terms, actor:signer});
  }
  async function manageFunds(operation:"fund"|"close"|"recoverLateDeposit"){
    if(!enabled||!agreement||!address||!signer||!provider||!same(signer,agreement.owner))
      throw Error("Connect the agreement owner");
    const wallet=createWalletClient({account:signer,chain,transport:custom(provider)});
    if(await wallet.getChainId()!==196||await client.getChainId()!==196)throw Error("Switch to X Layer");
    const current=await loadAgreement(address);
    if(!same(signer,current.owner))throw Error("The account owner changed");
    let transaction:Hex;
    if(operation==="fund"){
      if(!fundingReview||current.closed)throw Error("Review a deposit to an open account");
      const {request,result}=await client.simulateContract({address:usdc,abi:fundingAbi,functionName:"transfer",
        args:[address,BigInt(fundingReview)],account:signer});
      if(!result)throw Error("USDC did not accept this transfer");
      transaction=await wallet.writeContract(request);
    }else{
      const {request}=await client.simulateContract({address,abi,functionName:operation,account:signer});
      transaction=await wallet.writeContract(request);
    }
    setNotice("Transaction submitted. Awaiting confirmation.");
    const receipt=await client.waitForTransactionReceipt({hash:transaction});
    if(receipt.status!=="success")throw Error("Account transaction reverted");
    if(operation==="fund"&&!receipt.logs.some(log=>{
      if(!same(log.address,usdc))return false;
      try{
        const {args}=decodeEventLog({abi:fundingAbi,eventName:"Transfer",topics:log.topics,data:log.data});
        return same(args.from,signer)&&same(args.to,address)&&args.value===BigInt(fundingReview!);
      }catch{return false;}
    }))throw Error("The receipt did not verify the reviewed deposit");
    setAgreement(await loadAgreement(address));setFundingReview(undefined);
    setNotice(operation==="fund"?"USDC deposit confirmed":operation==="close"?"Agreement closed":"Late deposit recovered");
  }
  async function reviewApproval() {
    if(!address||!agreement||!signer||!same(signer,agreement.approver))throw Error("Connect the named approver");
    setApproval(undefined);
    if(approvalText.length>1200)throw Error("Approval request is too long");
    const request=JSON.parse(approvalText);
    const {actor,recipient,amount,nonce,deadline,task}=request;
    const uint64=(value:unknown)=>typeof value==="string"&&/^(0|[1-9]\d{0,19})$/.test(value)&&BigInt(value)<=0xffffffffffffffffn;
    if(!same(request.account,address)||request.terms!==agreement.terms||
       !isAddress(actor)||(!same(actor,agreement.owner)&&!same(actor,agreement.agent))||
       !isAddress(recipient)||!same(recipient,agreement.recipient)||task!==agreement.task||
       !Number.isInteger(amount)||amount<1||amount>0xffffffff||!uint64(nonce)||!uint64(deadline))
      throw Error("Approval request does not match this agreement");
    const block=await client.getBlock();
    const intent:Intent={recipient,amount,nonce:BigInt(nonce),deadline:BigInt(deadline),task};
    if(intent.deadline<block.timestamp||intent.deadline>block.timestamp+86400n)throw Error("The payment expiry is outside the review window");
    const current=await client.readContract({address,abi,functionName:"nonceFor",args:[actor],blockNumber:block.number});
    if(current!==intent.nonce)throw Error("The payment nonce has changed");
    const digest=await client.readContract({address,abi,functionName:"digest",args:[intent,actor],blockNumber:block.number});
    setApproval({intent,actor,digest});
  }
  async function submitApproval(revoke:boolean) {
    if(!enabled||!address||!provider||!signer||!agreement||!approval||!same(signer,agreement.approver))
      throw Error("Review the exact payment as the named approver");
    const wallet=createWalletClient({account:signer,chain,transport:custom(provider)});
    if(await wallet.getChainId()!==196)throw Error("Switch your wallet to X Layer");
    const args=[approval.intent,approval.actor] as const;
    const digest=await client.readContract({address,abi,functionName:"digest",args});
    if(digest!==approval.digest)throw Error("The authority version has changed. Review a fresh request");
    const tx={address,abi,account:signer} as const;
    let transaction: Hex;
    if(revoke){
      const {request}=await client.simulateContract({...tx,functionName:"revokeApproval",args:[digest]});
      transaction=await wallet.writeContract(request);
    }else{
      // Exact, reviewable fee bounds: gas 1.2 x estimate (at most 67,151), max fee 0.05 gwei, priority 1 wei.
      const {request}=await client.simulateContract({...tx,functionName:"approve",args});
      const [estimate,head]=await Promise.all([client.estimateContractGas(request),client.getBlock()]);
      const gas=(estimate*12n+9n)/10n<67151n?(estimate*12n+9n)/10n:67151n;
      if(gas*10n<estimate*11n)throw Error("The approval needs more gas than its approved limit");
      if((head.baseFeePerGas??0n)+1n>50_000_000n)throw Error("Network fees are above 0.05 gwei. Try again shortly");
      transaction=await wallet.writeContract({address,abi,account:signer,chain,functionName:"approve",args,type:"eip1559",gas,maxFeePerGas:50_000_000n,maxPriorityFeePerGas:1n});
    }
    setNotice("Waiting for X Layer confirmation.");
    const receipt=await client.waitForTransactionReceipt({hash:transaction});
    if(receipt.status!=="success")throw Error("The approval transaction reverted");
    setNotice(revoke?"Exact approval revoked":"Exact approval confirmed. The payer can submit the reviewed intent.");
  }
  async function write(operation: "accept"|"revoke"|"execute") {
    if (!enabled || !address || !provider || !signer || !agreement) throw Error("Wallet actions are disabled");
    const wallet = createWalletClient({account:signer,chain,transport:custom(provider)});
    if (await wallet.getChainId() !== 196) throw Error("Switch your wallet to X Layer");
    let transaction: Hex;
    if (operation === "execute") {
      if (!review?.paid || !same(review.actor,signer) || review.terms !== agreement.terms) throw Error("Review an eligible payment first");
      const request = {address,abi,functionName:"execute",args:[review.intent],account:signer} as const;
      const {result} = await client.simulateContract(request);
      if (result !== review.paid) throw Error("The policy decision changed. Review the payment again");
      const [estimate, block] = await Promise.all([client.estimateContractGas(request),client.getBlock()]);
      const gas = (estimate * 120n + 99n) / 100n;
      if (gas > block.gasLimit) throw Error("Payment exceeds the block gas limit");
      transaction = await wallet.writeContract({...request,gas});
    } else if (operation === "accept") {
      if (!same(signer,agreement.agent)) throw Error("Only the named agent can accept these terms");
      transaction = await wallet.writeContract({address,abi,functionName:"accept",args:[agreement.terms]});
    } else {
      if (!same(signer,agreement.agent) && !same(signer,agreement.owner)) throw Error("Only a participant can revoke delegation");
      transaction = await wallet.writeContract({address,abi,functionName:"revoke"});
    }
    setNotice("Transaction submitted. Awaiting confirmation.");
    const receipt = await client.waitForTransactionReceipt({hash:transaction});
    if (receipt.status !== "success") throw Error("Transaction reverted");
    if (operation === "execute") {
      const decision = receipt.logs.filter(log=>same(log.address,address)).flatMap(log=>{
        try {
          const decoded = decodeEventLog({abi,eventName:"PaymentDecision",topics:log.topics,data:log.data});
          return [decoded.args];
        } catch { return []; }
      });
      if (decision.length !== 1 || !review || !same(decision[0].actor,signer) ||
          !same(decision[0].recipient,review.intent.recipient) || decision[0].amount !== review.intent.amount)
        throw Error("The receipt did not contain the exact reviewed payment decision");
      setHash(transaction);
      setNotice(decision[0].paid ? "Protected USDC payment confirmed" : "Payment denied on-chain. No USDC was sent.");
      setReview(undefined);
    } else {
      setAgreement(await loadAgreement(address));
      setNotice(operation === "accept" ? "Agreement acceptance confirmed" : "Delegation revocation confirmed");
    }
  }
  const participant = agreement && signer && (same(signer,agreement.owner) || same(signer,agreement.agent));
  return <div className="shared-agreement">
    <h2 id="shared-agreement">Create or open an agreement on X Layer</h2>
    <p>Connect your own wallet to create an agreement, or open one by address. Its owner, agent and approver each review the exact terms here and sign their own actions: funding, acceptance, approval, payment, revocation and closure. Every write is previewed first, and you pay the network fee in OKB. Nweta has not been independently audited, so fund only what you are prepared to put at risk.</p>
    {!address && <p className="callout">No agreement account is connected here, so there is nothing to accept or pay from. Prepare and save the terms in your workspace, and test them against the live circuit, without spending anything.</p>}
    {address && <button disabled={busy} onClick={()=>void action(()=>open(address))}>Read agreement from X Layer</button>}
    <button className="secondary" disabled={busy} onClick={()=>setShowLookup(value=>!value)}>Open an agreement by address</button>
    {showLookup&&<form onSubmit={event=>{event.preventDefault();void action(()=>open(lookup));}}>
      <label>Agreement account address<input value={lookup} onChange={event=>setLookup(event.target.value)} required/></label>
      <button disabled={busy}>Read account</button>
    </form>}
    {enabled && !signer && (agreement||sharedCreationConfigured) && <SignerPicker role="participant" busy={busy} onPick={(a,p)=>connect(a,p)}/>}
    {enabled&&signer&&provider&&<CreateSharedAgreement signer={signer} provider={provider} onCreated={open}/>}
    {agreement && <>
      <h2>Fixed-term agreement</h2>
      <dl style={{overflowWrap:"anywhere"}}>
        <dt>Terms digest</dt><dd>{agreement.terms}</dd>
        <dt>Owner</dt><dd>{agreement.owner}</dd>
        <dt>Scoped agent</dt><dd>{agreement.agent}</dd>
        <dt>Trusted approver</dt><dd>{agreement.approver}</dd>
        <dt>Agent recipient</dt><dd>{agreement.recipient}</dd>
        <dt>Task scope</dt><dd>{agreement.task}</dd>
        {["Daily budget","Payment cap","Protected reserve","Approval threshold","Agent allowance"].map((label,i)=>
          <div key={label}><dt>{label}</dt><dd>{formatUnits(BigInt(agreement.config[i]),6)} USDC</dd></div>)}
        <dt>Delegation window</dt><dd>{new Date(agreement.config[5]*1000).toISOString()} to {new Date(agreement.config[6]*1000).toISOString()}</dd>
        <dt>Consent</dt><dd>{agreement.closed ? "Closed" : agreement.revoked ? "Revoked" : agreement.accepted ? "Accepted" : "Awaiting agent acceptance"}</dd>
        <dt>Account funds</dt><dd>{formatUnits(agreement.balance,6)} USDC</dd>
      </dl>
      {enabled&&signer&&same(signer,agreement.owner)&&<section aria-labelledby="shared-funds">
        <h2 id="shared-funds">Account funds</h2>
        {agreement.closed
          ? <button disabled={busy||agreement.balance===0n} onClick={()=>void action(()=>manageFunds("recoverLateDeposit"))}>Recover late deposit</button>
          : <>
            <label>Deposit amount in USDC<input inputMode="decimal" value={funding} onChange={event=>{setFunding(event.target.value);setFundingReview(undefined);}}/></label>
            <button disabled={busy} onClick={()=>void action(async()=>setFundingReview(amountUnits(funding)))}>Review deposit</button>
            {fundingReview&&<div className="callout break">{formatUnits(BigInt(fundingReview),6)} USDC to {address}.
              <button disabled={busy} onClick={()=>void action(()=>manageFunds("fund"))}>Confirm deposit</button></div>}
            <p>Closing after the agreement expires returns the remaining USDC to the current owner.</p>
            <button disabled={busy} onClick={()=>void action(()=>manageFunds("close"))}>Close after expiry</button>
          </>}
      </section>}
      {enabled && participant && !agreement.closed && <>
        {signer && same(signer,agreement.agent) && !agreement.accepted && !agreement.revoked &&
          <button disabled={busy} onClick={()=>void action(()=>write("accept"))}>Accept these exact terms</button>}
        {!agreement.revoked && <button disabled={busy} onClick={()=>void action(()=>write("revoke"))}>Revoke delegation</button>}
        <h2>Protected payment</h2>
        <label>Voice or typed instruction<input value={instruction} onChange={event=>{setInstruction(event.target.value);setReview(undefined);}} placeholder="Pay 0.25 USDC"/></label>
        <p className="muted">Speech recognition uses your browser’s speech service. It fills the instruction only. Review the exact amount and recipient before paying.</p>
        <button className="secondary" disabled={busy||listening} onClick={()=>void action(async()=>listen())}>Use microphone</button>
        <button className="secondary" disabled={busy||!instruction.trim()} onClick={()=>void action(async()=>{
          const parsed=/^(?:pay|send)\s+(\d+(?:\.\d{1,6})?)\s+USDC[.!]?$/i.exec(instruction.trim());
          if(!parsed)throw Error("Use an exact instruction such as Pay 0.25 USDC");
          amountUnits(parsed[1]);setAmount(parsed[1]);setReview(undefined);
        })}>Use instruction amount</button>
        <label>Amount in USDC<input inputMode="decimal" value={amount} onChange={event=>{setAmount(event.target.value);setReview(undefined);}} /></label>
        <button disabled={busy} onClick={()=>void action(prepare)}>Review payment</button>
        {review && <>
          <p>{formatUnits(BigInt(review.intent.amount),6)} USDC to {review.intent.recipient}. {review.paid ?
            "The current simulation permits this payment." : "The current simulation denies this payment."}</p>
          {review.paid && <button disabled={busy} onClick={()=>void action(()=>write("execute"))}>Confirm protected payment</button>}
          {!review.paid && address && <button className="secondary" disabled={busy} onClick={()=>void action(async()=>{
            const {nonce,deadline,...payment}=review.intent;
            await navigator.clipboard.writeText(JSON.stringify({...payment,nonce:String(nonce),deadline:String(deadline),
              account:address,terms:review.terms,actor:review.actor}));
            setNotice("Payment request copied. Share it only with the trusted approver.");
          })}>Copy request for approver</button>}
          {!review.paid && <button className="secondary" disabled={busy} onClick={()=>void action(async()=>{
            if(!address||!signer)return;
            const {result}=await client.simulateContract({address,abi,functionName:"execute",args:[review.intent],account:signer});
            setReview({...review,paid:result});
            setNotice(result?"The exact payment is now permitted. Review it before confirming.":"The policy still denies this payment.");
          })}>Check this payment again</button>}
        </>}
      </>}
      {enabled && signer && same(signer,agreement.approver) && <section aria-labelledby="approval-heading">
        <h2 id="approval-heading">Exact payment approval</h2>
        <label>Payment request<textarea value={approvalText} onChange={event=>{setApprovalText(event.target.value);setApproval(undefined);}} /></label>
        <button disabled={busy} onClick={()=>void action(reviewApproval)}>Review requested payment</button>
        {approval && <>
          <p className="break">{formatUnits(BigInt(approval.intent.amount),6)} USDC to {approval.intent.recipient}
            {" · "}requested by {approval.actor}{" · "}expires {new Date(Number(approval.intent.deadline)*1000).toISOString()}</p>
          <p className="break">Payment digest {approval.digest}</p>
          <button disabled={busy} onClick={()=>void action(()=>submitApproval(false))}>Approve this exact payment</button>
          <button className="secondary" disabled={busy} onClick={()=>void action(()=>submitApproval(true))}>Revoke this exact approval</button>
        </>}
      </section>}
      {enabled && address && signer && provider &&
        <SharedRecovery address={address} signer={signer} provider={provider}
          onRotation={async()=>{setReview(undefined);setAgreement(await loadAgreement(address));}} />}
    </>}
    <p role="status">{notice}</p>
    {hash && address && <p className="break">
      <a href={`/protocol/index.html?account=${address}&hash=${hash}#receipt-form`}>Replay this decision</a>
      {" · "}<a href={`https://www.okx.com/web3/explorer/xlayer/tx/${hash}`}>View its transaction on X Layer</a>
    </p>}
  </div>;
}
