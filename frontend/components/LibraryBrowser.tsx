"use client";
import {useMemo,useState} from "react";
import Link from "next/link";
import library from "../lib/library.json";
import {Status} from "./site/Status";

type Design={id:string;name:string;inputs:string[];nIn:number;nOut:number;nState:number;gates:number};
// Designs whose exact logic is part of the registered mainnet graph (see docs/xlayer-mainnet.json).
const onMainnet:Record<string,string>={C07:"Registered as circuit 38",C08:"Registered as circuit 39",R02:"Its exact-arithmetic successor is registered as root circuit 43 (circuits 38–43)"};
const plain:Record<string,string>={
  C01:"Owner signed, within limits, and approved where required.",C02:"No single payment above a cap.",C03:"Total spending stays within a budget.",C04:"Always keep a reserve in the account.",C05:"Unknown recipients only receive a small trial until they cool off.",C06:"Above a threshold, enough approvers must agree.",C07:"The same payment twice is refused unless cleared.",C08:"One violation stops spending until reset.",C09:"Wait until a cooling-off time has passed.",C10:"Release a milestone once attested and accepted, only once.",C11:"Track whether an agreement is active or closed.",C12:"An agent spends only within its allowance.",C13:"Authority only between a start and end time.",C14:"A recurring payment no more often than its interval.",C15:"Split an amount by an exact fraction.",C16:"Release only with condition and consent, before expiry.",
  A01:"A budget over a rolling two-bucket window.",A02:"Only known, cooled-off recipients.",A03:"Approvals weighted by approver.",A04:"A brake that allows one strike, then stops.",A05:"Reserve as a share of the starting balance.",A06:"An agent allowance tied to a matched task.",A07:"Milestones released strictly in order.",A08:"A split that changes above a threshold.",
  R01:"Personal protection: budget, reserve, recipient guard and approvals together.",R02:"Agent protection: allowance, dates, duplicates and the brake together.",R03:"Financial agreement: lifecycle, approvals, milestones and conditions.",R04:"Treasury protection: budget, reserve, approvals and distribution.",
};
type Kind="all"|"primitive"|"alternative"|"composition"|"mainnet";

export function LibraryBrowser(){
  const [q,setQ]=useState("");const [kind,setKind]=useState<Kind>("all");
  const all=useMemo(()=>[
    ...(library.primitives as Design[]).map(d=>({...d,kind:"primitive" as const})),
    ...(library.alternatives as Design[]).map(d=>({...d,kind:"alternative" as const})),
    ...library.compositions.map(c=>({id:c.id,name:c.name,children:c.children,kind:"composition" as const})),
  ],[]);
  const shown=all.filter(d=>(kind==="all"||(kind==="mainnet"?d.id in onMainnet:d.kind===kind))&&(!q||(d.id+" "+d.name+" "+(plain[d.id]||"")).toLowerCase().includes(q.toLowerCase())));
  return <>
    <div className="filters" role="search">
      <label htmlFor="lib-q">Search designs<input id="lib-q" type="search" value={q} onChange={e=>setQ(e.target.value)} placeholder="budget, brake, approval…"/></label>
      <label htmlFor="lib-k">Show<select id="lib-k" value={kind} onChange={e=>setKind(e.target.value as Kind)}><option value="all">All 28 designs</option><option value="mainnet">On mainnet</option><option value="primitive">Original rules (16)</option><option value="alternative">Alternatives (8)</option><option value="composition">Compositions (4)</option></select></label>
    </div>
    <p role="status" className="muted">{shown.length} of {all.length} designs</p>
    <ul className="catalog">{shown.map(d=><li key={d.id}>
      <span className="id">{d.id}</span>
      <div><h3>{d.name}</h3><p>{plain[d.id]}</p>
        <p className="meta">{"gates" in d?<>{d.gates.toLocaleString("en-US")} gates · {d.nIn} input bits · {d.nOut} output{d.nOut>1?"s":""}{d.nState?` · ${d.nState} LATCH`:""} · inputs: <span className="mono">{d.inputs.join(", ")}</span></>:<>Composes {d.children.join(", ")} through native REF</>}</p></div>
      <div>{d.id in onMainnet?<Status kind="live">{onMainnet[d.id]}</Status>:<Status kind="simulation">Reviewed design, not registered</Status>}</div>
    </li>)}</ul>
    {shown.length===0&&<p className="empty">No designs match. Try another word.</p>}
    <p className="muted">Simulate any design in the <Link href="/studio">Studio</Link> or the <a href="/protocol/index.html">policy lab</a>, or with <code>node protocol/cli.mjs simulate C03 &apos;{"{"}"spent":1,"amount":2,"limit":5{"}"}&apos;</code>.</p>
  </>;
}
