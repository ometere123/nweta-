"use client";
import {useEffect,useState} from "react";
// @ts-ignore: vendored, byte-identical copy of protocol/agreement.mjs
import {inspectAgreement,acceptTransaction} from "../lib/engine/agreement.mjs";
import {Status} from "./site/Status";

type S={account:string;block:number;owner:string;agent:string;approver:string;terms:string;taskScope:string;agentRecipient:string;config:Record<string,string>;accepted:boolean;revoked:boolean;closed:boolean;agentSpent:string;agentNonce:string;agentBrake:string;ownerBrake:string};
// Official accounts are added here only after a verified Stage 3 deployment (docs/xlayer-mainnet.json).
const OFFICIAL:string[]=[];
const usdc=(m:string)=>(Number(m)/1e6).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:6});
const date=(s:string)=>new Date(Number(s)*1000).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"});
type Eth={request:(a:{method:string;params?:unknown[]})=>Promise<any>};

export function AgentAccept(){
  const [account,setAccount]=useState("");const [rpcUrl,setRpc]=useState("https://rpc.xlayer.tech");
  const [s,setS]=useState<S|null>(null);const [err,setErr]=useState("");const [busy,setBusy]=useState(false);
  const [signer,setSigner]=useState("");const [sent,setSent]=useState("");
  useEffect(()=>{const p=new URLSearchParams(location.search);const a=p.get("account");if(a)setAccount(a);
    const r=p.get("rpc");if(r&&/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(r))setRpc(r)},[]);
  const fork=rpcUrl!=="https://rpc.xlayer.tech";
  const official=!!s&&OFFICIAL.includes(s.account.toLowerCase());
  async function read(){setBusy(true);setErr("");setS(null);setSent("");try{setS(await inspectAgreement(account.trim(),{rpcUrl}))}catch(e){setErr(e instanceof Error?e.message:"Could not read this account")}finally{setBusy(false)}}
  async function connect(){const eth=(window as unknown as {ethereum?:Eth}).ethereum;if(!eth){setErr("No browser wallet found. Headless agents should use the CLI below.");return}
    try{const [a]=await eth.request({method:"eth_requestAccounts"});setSigner(a)}catch{setErr("Wallet connection was declined.")}}
  async function accept(){const eth=(window as unknown as {ethereum?:Eth}).ethereum;if(!eth||!s)return;setErr("");setBusy(true);
    try{const tx=acceptTransaction(s,signer);
      if(!fork){const chain=await eth.request({method:"eth_chainId"});if(parseInt(chain,16)!==196)throw Error("Switch your wallet to X Layer (chain 196) first.")}
      const hash=await eth.request({method:"eth_sendTransaction",params:[{from:tx.from,to:tx.to,data:tx.data,value:"0x0"}]});setSent(hash);await read()}
    catch(e){setErr(e instanceof Error?e.message:"Acceptance failed")}finally{setBusy(false)}}
  const canWrite=!!s&&(official||fork)&&!!signer&&signer.toLowerCase()===s.agent.toLowerCase()&&!s.accepted&&!s.revoked;

  return <div className="demo-grid">
    <section aria-labelledby="find-h">
      <h2 id="find-h" className="h3">1. Find the agreement</h2>
      <form onSubmit={e=>{e.preventDefault();void read()}}>
        <label htmlFor="acct">Agreement account address<input id="acct" className="mono" value={account} onChange={e=>setAccount(e.target.value)} placeholder="0x…" autoComplete="off"/></label>
        <button type="submit" disabled={busy} aria-busy={busy}>{busy?"Reading X Layer…":"Read the terms"}</button>
      </form>
      {fork&&<p><Status kind="fork"/> Reading a local fork at <span className="mono">{rpcUrl}</span>. Nothing here touches mainnet.</p>}
      <p className="muted">No Nweta agreement account is deployed on mainnet yet. Once Stage 3 is approved and verified, its address will be listed here.</p>
      <h2 className="h3">Headless agents</h2>
      <p>An autonomous agent doesn’t need this page or an account login. With its own keystore:</p>
      <pre tabIndex={0}><code>{`npx nweta-cli inspect <account>
npx nweta-cli accept-tx <account> <agent-address>
cast send <to> <data> --account <agent-keystore> --rpc-url https://rpc.xlayer.tech`}</code></pre>
      <p className="muted">Or <code>acceptAgreement({"{"}publicClient,walletClient{"}"},account,{"{"}confirm{"}"})</code> from <code>nweta-protocol/agreement</code> with the agent’s own wallet client.</p>
    </section>
    <section className="panel" aria-labelledby="terms-h" aria-live="polite">
      <h2 id="terms-h" className="h3">2. Review the exact terms</h2>
      {err&&<p className="error-box" role="alert">{err}</p>}
      {!s&&!err&&<p className="muted">Enter an agreement address to see what the agent would be agreeing to.</p>}
      {s&&<>
        <p>{s.revoked?<Status kind="refused">Revoked</Status>:s.accepted?<Status kind="allowed">Accepted by the agent</Status>:<Status kind="draft">Awaiting the agent’s acceptance</Status>} <Status kind={official?"live":fork?"fork":"simulation"}>{official?"Official Nweta account":fork?"Fork account":"Not an official Nweta account"}</Status></p>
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
        <p>Acceptance binds the agent to exactly this terms hash. It moves no money, and the agent or owner can revoke it at any time.</p>
        <div className="cta">
          {!signer?<button type="button" className="secondary" onClick={()=>void connect()}>Connect the agent’s wallet</button>:<p className="muted">Connected: <span className="mono">{signer}</span>{signer.toLowerCase()!==s.agent.toLowerCase()&&" (not this agreement’s agent)"}</p>}
          <button type="button" disabled={!canWrite||busy} onClick={()=>void accept()}>Accept these exact terms</button>
        </div>
        {!official&&!fork&&<p className="muted">Acceptance is disabled until this account is a verified, official Nweta deployment.</p>}
        {sent&&<p><Status kind={fork?"fork":"live"}/> Sent: <span className="mono break">{sent}</span></p>}
      </>}
    </section>
  </div>;
}
