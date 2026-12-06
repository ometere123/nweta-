"use client";
import {useMemo,useState} from "react";
import Link from "next/link";
import library from "../lib/library.json";
import {Status} from "./site/Status";

type Design={id:string;name:string;inputs:string[];nIn:number;nOut:number;nState:number;gates:number};
// Designs whose exact logic is part of the registered mainnet graph (see docs/xlayer-mainnet.json).
import {plain} from "../lib/designs";
const onMainnet:Record<string,string>={C07:"Registered as circuit 38",C08:"Registered as circuit 39",R02:"Its exact-arithmetic successor is registered as root circuit 43 (circuits 38–43)"};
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
      <div><h3><Link href={`/library/${d.id}`}>{d.name}</Link></h3><p>{plain[d.id]}</p>
        <p className="meta">{"gates" in d?<>{d.gates.toLocaleString("en-US")} gates · {d.nIn} input bits · {d.nOut} output{d.nOut>1?"s":""}{d.nState?` · ${d.nState} LATCH`:""} · inputs: <span className="mono">{d.inputs.join(", ")}</span></>:<>Composes {d.children.join(", ")} through native REF</>}</p></div>
      <div>{d.id in onMainnet?<Status kind="live">{onMainnet[d.id]}</Status>:<Status kind="simulation">Reviewed design, not registered</Status>}</div>
    </li>)}</ul>
    {shown.length===0&&<p className="empty">No designs match. Try another word.</p>}
    <p className="muted">Simulate any design in the <Link href="/studio">Studio</Link> or the <a href="/protocol/index.html">policy lab</a>, or with <code>node protocol/cli.mjs simulate C03 &apos;{"{"}"spent":1,"amount":2,"limit":5{"}"}&apos;</code>.</p>
  </>;
}
