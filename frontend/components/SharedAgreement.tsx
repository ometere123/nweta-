"use client";

import Link from "next/link";
import {useState} from "react";
import {
  createWalletClient, custom, decodeEventLog, formatUnits, isAddress, parseAbi,
  type Address, type EIP1193Provider, type Hex,
} from "viem";
import {chain, client} from "../lib/chain";
import {SharedRecovery} from "./SharedRecovery";

const abi = parseAbi([
  "function sharedArithmetic() view returns (bool)",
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
  "function nonceFor(address actor) view returns (uint64)",
  "function accept(bytes32 expected)",
  "function revoke()",
  "function execute((address recipient,uint32 amount,uint64 nonce,uint64 deadline,bytes32 task) p) returns (bool paid)",
  "event PaymentDecision(bytes32 indexed digest,address indexed actor,address indexed recipient,uint32 amount,bool paid)",
]);
const usdc = "0xB6CEceAB302E2E4948951eE7843FC24E92933061";
const configured = process.env.NEXT_PUBLIC_SHARED_POLICY_ACCOUNT || "";
const enabled = process.env.NEXT_PUBLIC_LIVE_ENABLED === "true";
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

async function loadAgreement(address: Address) {
  if (await client.getChainId() !== 196) throw Error("The agreement requires X Layer chain 196");
  const blockNumber = await client.getBlockNumber();
  async function read<T extends "sharedArithmetic"|"owner"|"agent"|"approver"|"asset"|"terms"|"taskScope"|"agentRecipient"|"config"|"accepted"|"revoked">(functionName: T) {
    return client.readContract({address, abi, functionName, blockNumber});
  }
  const [shared, asset, owner, agent, approver, terms, task, recipient, config, accepted, revoked] = await Promise.all([
    read("sharedArithmetic"), read("asset"), read("owner"), read("agent"), read("approver"),
    read("terms"), read("taskScope"), read("agentRecipient"), read("config"), read("accepted"), read("revoked"),
  ]);
  if (!shared || !same(asset, usdc)) throw Error("The configured account does not match the expected shared USDC agreement");
  return {owner, agent, approver, terms, task, recipient, config, accepted, revoked};
}

type Agreement = Awaited<ReturnType<typeof loadAgreement>>;
type Intent = {recipient: Address; amount: number; nonce: bigint; deadline: bigint; task: Hex};

export function SharedAgreement() {
  const [agreement, setAgreement] = useState<Agreement>();
  const [signer, setSigner] = useState<Address>();
  const [provider, setProvider] = useState<EIP1193Provider>();
  const [amount, setAmount] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<{intent: Intent; paid: boolean; terms: Hex; actor: Address}>();
  const [hash, setHash] = useState<Hex>();
  const address = isAddress(configured) ? configured : undefined;

  async function action(run: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    try { await run(); }
    catch (error) { setNotice(error instanceof Error ? error.message.split("\n")[0] : "The request failed"); }
    finally { setBusy(false); }
  }
  async function connect() {
    const wallet = (window as Window & {ethereum?: EIP1193Provider}).ethereum;
    if (!wallet) throw Error("Open this page with an Ethereum browser wallet");
    const [account] = await wallet.request({method:"eth_requestAccounts"});
    if (!account || !isAddress(account)) throw Error("The wallet did not return an account");
    setProvider(wallet);
    setSigner(account);
    setReview(undefined);
  }
  async function prepare() {
    if (!address || !signer || !agreement) return;
    setReview(undefined);
    if (!/^(0|[1-9]\d{0,3})(\.\d{1,6})?$/.test(amount)) throw Error("Enter an exact USDC amount with at most six decimals");
    const [whole, fraction = ""] = amount.split(".");
    const units = BigInt(whole) * 1_000_000n + BigInt(fraction.padEnd(6,"0"));
    if (units < 1n || units > 0xffffffffn) throw Error("Amount is outside the supported exact range");
    const block = await client.getBlock();
    const nonce = await client.readContract({address, abi, functionName:"nonceFor", args:[signer], blockNumber:block.number});
    const intent = {recipient:agreement.recipient, amount:Number(units), nonce, deadline:block.timestamp + 300n, task:agreement.task};
    const simulation = await client.simulateContract({address, abi, functionName:"execute", args:[intent], account:signer});
    setReview({intent, paid:simulation.result, terms:agreement.terms, actor:signer});
  }
  async function write(operation: "accept"|"revoke"|"execute") {
    if (!enabled || !address || !provider || !signer || !agreement) throw Error("Wallet actions are disabled");
    const wallet = createWalletClient({account:signer,chain,transport:custom(provider)});
    if (await wallet.getChainId() !== 196) throw Error("Switch your wallet to X Layer");
    let transaction: Hex;
    if (operation === "execute") {
      if (!review || !same(review.actor,signer) || review.terms !== agreement.terms) throw Error("Review the exact payment first");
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
  return <main id="main" className="reading">
    <nav aria-label="Agreement navigation" className="agreement-nav">
      <Link className="wordmark" href="/">Nweta</Link>
      <a href="/protocol/index.html">Policy lab and proof</a>
    </nav>
    <h1>Human and agent agreement</h1>
    <p>Review the exact terms before accepting or initiating a protected USDC payment.</p>
    {!address && <p className="callout">No shared account is configured. The policy lab is available without a wallet.</p>}
    {address && <button disabled={busy} onClick={()=>void action(async()=>setAgreement(await loadAgreement(address)))}>Read agreement from X Layer</button>}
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
        <dt>Consent</dt><dd>{agreement.revoked ? "Revoked" : agreement.accepted ? "Accepted" : "Awaiting agent acceptance"}</dd>
      </dl>
      {enabled && !signer && <button disabled={busy} onClick={()=>void action(connect)}>Connect wallet</button>}
      {enabled && participant && <>
        {signer && same(signer,agreement.agent) && !agreement.accepted && !agreement.revoked &&
          <button disabled={busy} onClick={()=>void action(()=>write("accept"))}>Accept these exact terms</button>}
        {!agreement.revoked && <button disabled={busy} onClick={()=>void action(()=>write("revoke"))}>Revoke delegation</button>}
        <h2>Protected payment</h2>
        <label>Amount in USDC<input inputMode="decimal" value={amount} onChange={event=>{setAmount(event.target.value);setReview(undefined);}} /></label>
        <button disabled={busy} onClick={()=>void action(prepare)}>Review payment</button>
        {review && <>
          <p>{formatUnits(BigInt(review.intent.amount),6)} USDC to {review.intent.recipient}. {review.paid ?
            "The current simulation permits this payment." : "The current simulation denies this payment. Recording a denial can consume a nonce and activate a restriction."}</p>
          <button disabled={busy} onClick={()=>void action(()=>write("execute"))}>{review.paid ? "Confirm protected payment" : "Record on-chain denial"}</button>
        </>}
      </>}
      {enabled && address && signer && provider &&
        <SharedRecovery address={address} signer={signer} provider={provider}
          onRotation={async()=>{setReview(undefined);setAgreement(await loadAgreement(address));}} />}
    </>}
    <p role="status">{notice}</p>
    {hash && address && <p className="break">
      <a href={`/protocol/index.html?account=${address}&hash=${hash}#receipt-form`}>Replay this decision</a>
      {" · "}<a href={`https://www.okx.com/web3/explorer/xlayer/tx/${hash}`}>View its transaction on X Layer</a>
    </p>}
  </main>;
}
