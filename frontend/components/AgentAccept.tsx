"use client";
import {useEffect,useState} from "react";
import type {Address,EIP1193Provider,Hex} from "viem";
// @ts-ignore: vendored, byte-identical copy of protocol/agreement.mjs
import {inspectAgreement,acceptTransaction} from "../lib/engine/agreement.mjs";
import {Status} from "./site/Status";
import {SignerPicker,WalletProvider} from "./wallet/Wallets";
import {isSharedAccountRuntime} from "./CreateSharedAgreement";
import {forkTestingBuild,isOfficial,MAINNET_RPC,OFFICIAL_ACCOUNTS} from "../lib/official";

type S={account:string;block:number;owner:string;agent:string;approver:string;terms:string;taskScope:string;agentRecipient:string;config:Record<string,string>;accepted:boolean;revoked:boolean;closed:boolean;agentSpent:string;agentNonce:string;agentBrake:string;ownerBrake:string};
type Sent={hash:Hex;status:"pending"|"confirmed"|"failed";block?:number};
const usdc=(m:string)=>(Number(m)/1e6).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:6});
const date=(s:string)=>new Date(Number(s)*1000).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"});
const same=(a:string,b:string)=>a.toLowerCase()===b.toLowerCase();
async function rpc(url:string,method:string,params:unknown[]){
  const r=await fetch(url,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})});
  const j=await r.json();if(j.error)throw Error(j.error.message);return j.result;
}

export function AgentAccept(){return <WalletProvider><Accept/></WalletProvider>;}

function Accept(){
  const [account,setAccount]=useState("");const [rpcUrl,setRpc]=useState(MAINNET_RPC);
  const [s,setS]=useState<S|null>(null);const [provenance,setProvenance]=useState(false);
  const [err,setErr]=useState("");const [busy,setBusy]=useState(false);
  const [signer,setSigner]=useState<Address>();const [provider,setProvider]=useState<EIP1193Provider>();
  const [sent,setSent]=useState<Sent>();
  useEffect(()=>{const p=new URLSearchParams(location.search);const a=p.get("account");if(a)setAccount(a);
    const r=p.get("rpc");if(forkTestingBuild&&r&&/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(r))setRpc(r)},[]);
  const fork=forkTestingBuild&&rpcUrl!==MAINNET_RPC;

  async function load(address:string){
    const state:S=await inspectAgreement(address.trim(),{rpcUrl});
    const code=await rpc(rpcUrl,"eth_getCode",[address.trim(),"latest"]) as Hex;
    // Provenance: listed official account AND the reviewed runtime; forks only in fork-testing builds.
    setProvenance(isSharedAccountRuntime(code)&&(isOfficial(state.account)||fork));
    return state;
  }
  async function read(){setBusy(true);setErr("");setS(null);try{setS(await load(account))}catch(e){setErr(e instanceof Error?e.message:"Could not read this account")}finally{setBusy(false)}}

  async function accept(){
    if(!s||!signer||!provider)return;setErr("");setBusy(true);
    try{
      const chain=parseInt(await provider.request({method:"eth_chainId"}),16);
      if(chain!==196)throw Error("Switch the agent wallet to X Layer (chain 196).");
      const fresh=await load(s.account);   // verify the intended agreement immediately before signing
      if(fresh.terms!==s.terms)throw Error("The agreement terms changed since you reviewed them. Read them again.");
      setS(fresh);
      const tx=acceptTransaction(fresh,signer); // refuses a wrong signer, revoked or already accepted
      const hash=await provider.request({method:"eth_sendTransaction",params:[{from:tx.from as Address,to:tx.to as Address,data:tx.data as Hex,value:"0x0"}]}) as Hex;
      setSent({hash,status:"pending"});
      let receipt:{status:string;blockNumber:string}|null=null;
      for(let i=0;i<90&&!receipt;i++){receipt=await rpc(rpcUrl,"eth_getTransactionReceipt",[hash]);if(!receipt)await new Promise(r=>setTimeout(r,2000));}
      if(!receipt){setErr("No receipt yet. The transaction hash is kept below; check it before trying again.");return;}
      if(receipt.status!=="0x1"){setSent({hash,status:"failed",block:Number(BigInt(receipt.blockNumber))});throw Error("The acceptance transaction reverted.");}
      setSent({hash,status:"confirmed",block:Number(BigInt(receipt.blockNumber))});
      const after=await load(s.account);setS(after);
      if(!after.accepted)setErr("The receipt succeeded but the account does not report acceptance. Investigate before retrying.");
    }catch(e){setErr(e instanceof Error?e.message.split("\n")[0]:"Acceptance failed")}finally{setBusy(false)}
  }
  const canWrite=!!s&&provenance&&!!signer&&same(signer,s.agent)&&!s.accepted&&!s.revoked&&!s.closed&&sent?.status!=="pending";

  return <div className="demo-grid">
    <section aria-labelledby="find-h">
      <h2 id="find-h" className="h3">1. Find the agreement</h2>
      <form onSubmit={e=>{e.preventDefault();void read()}}>
        <label htmlFor="acct">Agreement account address<input id="acct" className="mono" value={account} onChange={e=>setAccount(e.target.value)} placeholder="0x…" autoComplete="off"/></label>
        <button type="submit" disabled={busy} aria-busy={busy}>{busy?"Reading X Layer…":"Read the terms"}</button>
      </form>
      {fork&&<p><Status kind="fork"/> Fork-testing build reading <span className="mono">{rpcUrl}</span>. Nothing here touches mainnet.</p>}
      {OFFICIAL_ACCOUNTS.length
        ?<p className="muted">Official Nweta agreement account on X Layer: {OFFICIAL_ACCOUNTS.map(a=><button key={a} type="button" className="mono link-button" onClick={()=>setAccount(a)}>{a}</button>)}. Verified from its deployment receipt.</p>
        :<p className="muted">No official account is listed.</p>}
      <h2 className="h3">Headless agents</h2>
      <p>An autonomous agent doesn’t need this page or a login. With its own encrypted keystore:</p>
      <pre tabIndex={0}><code>{`npx @nweta/cli wallet create       # encrypted keystore, prints the address only
npx @nweta/cli balance <agent-address>
npx @nweta/cli gas-plan <agent-address> --payments 3
npx @nweta/cli inspect <account>
npx @nweta/cli accept-tx <account> <agent-address>
cast send <to> <data> --keystore <file> --rpc-url https://rpc.xlayer.tech`}</code></pre>
      <p className="muted">Or <code>acceptAgreement({"{"}publicClient,walletClient{"}"},account,{"{"}confirm{"}"})</code> from the agreement module with the agent’s own wallet client.</p>
    </section>
    <section className="panel" aria-labelledby="terms-h" aria-live="polite">
      <h2 id="terms-h" className="h3">2. Review the exact terms</h2>
      {err&&<p className="error-box" role="alert">{err}</p>}
      {!s&&!err&&<p className="muted">Enter an agreement address to see what the agent would be agreeing to.</p>}
      {s&&<>
        <p>{s.revoked?<Status kind="refused">Revoked</Status>:s.accepted?<Status kind="allowed">Accepted by the agent</Status>:<Status kind="draft">Awaiting the agent’s acceptance</Status>} <Status kind={provenance&&!fork?"live":fork?"fork":"simulation"}>{provenance&&!fork?"Official Nweta account":fork?"Fork account":"Not an official Nweta account"}</Status></p>
        {s.revoked&&<p className="callout"><strong>Not active.</strong> The agent’s authority under this agreement is revoked, so it cannot spend. This record is historical.</p>}
        <dl className="review">
          <div><dt>Agent signer</dt><dd className="mono break">{s.agent}</dd></div>
          <div><dt>May pay only</dt><dd className="mono break">{s.agentRecipient}</dd></div>
          <div><dt>Task (fingerprint)</dt><dd className="mono break">{s.taskScope}</dd></div>
          <div><dt>Allowance</dt><dd>{usdc(s.config.allowance)} USDC in total · {usdc(s.agentSpent)} spent</dd></div>
          <div><dt>Most per payment</dt><dd>{usdc(s.config.cap)} USDC · daily budget {usdc(s.config.budget)} · reserve {usdc(s.config.reserve)}</dd></div>
          <div><dt>Needs the approver above</dt><dd>{usdc(s.config.approvalThreshold)} USDC · approver <span className="mono break">{s.approver}</span></dd></div>
          <div><dt>Valid</dt><dd>{date(s.config.starts)} to {date(s.config.ends)}</dd></div>
          <div><dt>Agent’s brake</dt><dd>{s.agentBrake==="latched"?"Latched: the agent can’t pay until the owner releases it":"Released"}</dd></div>
          <div><dt>Terms hash</dt><dd className="mono break">{s.terms}</dd></div>
          <div><dt>Read at block</dt><dd>{s.block.toLocaleString("en-US")}</dd></div>
        </dl>
        <h2 className="h3">3. Accept with the agent’s own signer</h2>
        <p>Acceptance binds the agent to exactly this terms hash. It moves no money, and the agent or owner can revoke it at any time. The agent wallet needs a little OKB for gas.</p>
        {!signer?<SignerPicker role="agent" busy={busy} onPick={(a,p)=>{setSigner(a);setProvider(p)}}/>
          :<p className="muted">Signer: <span className="mono">{signer}</span>{!same(signer,s.agent)&&" (not this agreement’s agent)"}</p>}
        <div className="cta"><button type="button" disabled={!canWrite||busy} onClick={()=>void accept()}>Accept these exact terms</button></div>
        {!provenance&&<p className="muted">This page accepts only the official Nweta account. For an agreement you created, the agent accepts on the <a href="/agreements">Agreements</a> page, which checks the reviewed runtime and descriptors, or with the CLI.</p>}
        {sent&&<p><Status kind={sent.status==="confirmed"?"allowed":sent.status==="failed"?"refused":"draft"}>{sent.status==="confirmed"?`Confirmed in block ${sent.block?.toLocaleString("en-US")}`:sent.status==="failed"?"Reverted":"Waiting for confirmation"}</Status> <span className="mono break">{sent.hash}</span></p>}
      </>}
    </section>
  </div>;
}
