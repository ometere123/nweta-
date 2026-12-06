"use client";
import {useEffect,useState} from "react";
import {Status} from "./site/Status";
import {apiUrl} from "../lib/capabilities";
import replay from "../lib/fork-replay.json";

type Item={kind:string;txHash:string;blockNumber:number;actor?:string;recipient?:string;amount?:string;paid?:boolean;brakeAfter?:boolean|null};
const usdc=(m:string)=>(Number(m)/1e6).toFixed(2);
const tx=(h:string)=>`https://www.okx.com/web3/explorer/xlayer/tx/${h}`;

export function ProofExplorer(){
  const [q,setQ]=useState("");const [state,setState]=useState<"loading"|"done"|"error">("loading");
  const [data,setData]=useState<{items:Item[];status?:string;next:number|null}|null>(null);const [err,setErr]=useState("");
  async function load(search=""){
    setState("loading");setErr("");
    const s=search.trim();const param=!s?"":/^0x[0-9a-fA-F]{64}$/.test(s)?`?tx=${s}`:/^0x[0-9a-fA-F]{40}$/.test(s)?`?address=${s}`:null;
    if(param===null){setState("error");setErr("Enter a wallet or account address (0x + 40 hex) or a transaction hash (0x + 64 hex).");return;}
    try{const r=await fetch(`${apiUrl}/v1/proof/decisions${param}`);const j=await r.json();if(!r.ok)throw Error(j.error||"Explorer unavailable");setData(j);setState("done")}
    catch(e){setErr(e instanceof Error?e.message:"Explorer unavailable");setState("error")}
  }
  useEffect(()=>{void load()},[]);
  return <>
    <form role="search" className="filters" onSubmit={e=>{e.preventDefault();void load(q)}}>
      <label htmlFor="px-q">Search payments<input id="px-q" type="search" className="mono" value={q} onChange={e=>setQ(e.target.value)} placeholder="0x… address or transaction hash"/></label>
      <button type="submit">Search</button>
    </form>
    <div aria-live="polite" aria-busy={state==="loading"}>
      {state==="loading"&&<p className="muted">Loading recorded decisions…</p>}
      {state==="error"&&<p className="error-box" role="alert">{err}</p>}
      {state==="done"&&data&&(data.items.length===0
        ?<p className="empty"><Status kind="not-deployed"/> {data.status??"No recorded decisions match this search."}</p>
        :<div className="table-wrap"><table className="evidence-table"><caption>Recorded on X Layer mainnet</caption><thead><tr><th scope="col">Event</th><th scope="col">Actor</th><th scope="col">Recipient</th><th scope="col">USDC</th><th scope="col">Decision</th><th scope="col">Transaction</th></tr></thead>
          <tbody>{data.items.map(i=><tr key={i.txHash+i.kind}><td>{i.kind}</td><td className="mono break">{i.actor??"—"}</td><td className="mono break">{i.recipient??"—"}</td><td className="num">{i.amount?usdc(i.amount):"—"}</td><td>{i.kind==="decision"?(i.paid?"Paid":"Refused")+(i.brakeAfter?" · brake on":""):"—"}</td><td><a href={tx(i.txHash)} target="_blank" rel="noreferrer">Block {i.blockNumber.toLocaleString("en-US")}</a></td></tr>)}</tbody></table></div>)}
    </div>
    <details>
      <summary>Rehearsal evidence: nine fork decisions replayed on mainnet circuit 43</summary>
      <p><Status kind="fork"/> The complete demonstration ran on a private fork of X Layer at block {replay.forkBlock.toLocaleString("en-US")}. Nothing was broadcast. Each recorded root decision was then sent to the real circuit 43 on mainnet, which returned exactly the same output and brake state.</p>
      <div className="table-wrap"><table className="evidence-table"><thead><tr><th scope="col">USDC</th><th scope="col">Account decision</th><th scope="col">Recorded output / next</th><th scope="col">Mainnet output / next</th><th scope="col">Match</th></tr></thead>
        <tbody>{replay.rows.map((r,i)=><tr key={i}><td className="num">{usdc(r.amount)}</td><td>{r.paid?"Paid":"Refused"}</td><td className="mono">{r.recorded.output} / {r.recorded.next}</td><td className="mono">{r.mainnet.output} / {r.mainnet.next}</td><td>{r.matches?"Exact":"Differs"}</td></tr>)}</tbody></table></div>
      <p className="muted">A 0.15 payment can show root output 0x03 yet be refused: the root allows it, but the account’s exact-approval check (quorum) still requires the approver’s signature.</p>
    </details>
  </>;
}
