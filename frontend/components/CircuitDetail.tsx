"use client";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
// @ts-ignore: vendored, byte-identical copy of protocol/catalog.mjs (see protocol/build-library.mjs)
import {originals,alternatives,composite,compositionSpecs} from "../lib/engine/catalog.mjs";
// @ts-ignore
import {encodeInputs,evaluate,pack} from "../lib/engine/netlist.mjs";
import {evaluateLive} from "../lib/live-circuits";
import {registered} from "../lib/designs";
import {Status} from "./site/Status";

type C={id:string;name?:string;fields:[string,number][];nIn:number;nOut:number;nState:number;gateCount:number;netlist:string;children?:{rule:string}[]};
const LOCAL="0x00000000000000000000000000000000000000aa";
function load(id:string):{c:C;resolve:(cpu:string,i:string)=>C|undefined}{
  const logical:C[]=[...originals(),...alternatives()];
  const bindings=Object.fromEntries(logical.map((c,i)=>[c.id,{...c,processor:LOCAL,id:String(i+1)}]));
  const byId=new Map<string,C>(Object.values(bindings).map((c:any)=>[c.id,c]));
  const resolve=(cpu:string,i:string)=>cpu===LOCAL?byId.get(i):undefined;
  const c=id in compositionSpecs?composite(id,bindings):logical.find(x=>x.id===id)!;
  return {c,resolve};
}
async function sha256(hex:string){const b=new Uint8Array(hex.slice(2).match(/../g)!.map(x=>parseInt(x,16)));const d=await crypto.subtle.digest("SHA-256",b);return Array.from(new Uint8Array(d),x=>x.toString(16).padStart(2,"0")).join("")}
function download(name:string,text:string,type:string){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();URL.revokeObjectURL(a.href)}

export function CircuitDetail({id}:{id:string}){
  const {c,resolve}=useMemo(()=>load(id),[id]);
  const [values,setValues]=useState<Record<string,string>>(()=>Object.fromEntries(c.fields.map(([k])=>[k,"0"])));
  const [prior,setPrior]=useState(()=>pack(Array(c.nState).fill(0)) as string);
  const [res,setRes]=useState<{output:string;state:string}|null>(null);const [err,setErr]=useState("");
  const [live,setLive]=useState<{output:string;nextState?:string;block:string}|null>(null);const [busy,setBusy]=useState(false);
  const [hash,setHash]=useState("");useEffect(()=>{void sha256(c.netlist).then(setHash)},[c.netlist]);
  const reg=registered[id];
  function input(){return encodeInputs(c.fields,values) as string}
  function run(){setErr("");setLive(null);try{setRes(evaluate(c,input(),prior,resolve))}catch(e){setRes(null);setErr(e instanceof Error?e.message:"Invalid input")}}
  async function onChain(){if(!reg)return;setBusy(true);setErr("");try{run();const r=await evaluateLive(reg.circuit,input(),c.nState?prior:undefined);setLive(r)}catch(e){setErr(e instanceof Error?e.message:"X Layer could not be reached.")}finally{setBusy(false)}}
  const table=c.nIn<=4&&!c.children?Array.from({length:1<<c.nIn},(_,n)=>{const v=Object.fromEntries(c.fields.map(([k],i)=>[k,String((n>>i)&1)]));const r=evaluate(c,encodeInputs(c.fields,v),pack(Array(c.nState).fill(0)),resolve);return {v,r}}):null;
  const config={id,name:c.name??id,fields:c.fields,nIn:c.nIn,nOut:c.nOut,nState:c.nState,gateCount:c.gateCount,netlistSha256:hash,children:c.children?.map(x=>x.rule),registered:reg?{chainId:196,processor:"0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355",circuitId:reg.circuit}:null};

  return <div className="demo-grid">
    <section className="panel" aria-labelledby="sim-h">
      <h2 id="sim-h" className="h3">Simulate</h2>
      <p className="muted">Enter exact unsigned integers. Amounts are micro-USDC (1 USDC = 1,000,000).</p>
      <form onSubmit={e=>{e.preventDefault();run()}}><div className="field-grid">
        {c.fields.map(([k,n])=><label key={k} htmlFor={"f-"+k}>{k.replaceAll("_"," ")} <small>({n} bit{n>1?"s":""})</small><input id={"f-"+k} inputMode="numeric" value={values[k]} onChange={e=>{setValues(v=>({...v,[k]:e.target.value}));setRes(null);setLive(null)}}/></label>)}
        {c.nState>0&&<label htmlFor="f-prior">Prior state (packed hex)<input id="f-prior" className="mono" value={prior} onChange={e=>{setPrior(e.target.value);setRes(null)}}/></label>}
      </div>
      <div className="cta"><button type="submit">Run locally</button>{reg&&<button type="button" className="secondary" disabled={busy} aria-busy={busy} onClick={()=>void onChain()}>{busy?"Asking X Layer…":`Also ask circuit ${reg.circuit} on mainnet`}</button>}</div></form>
      <div aria-live="polite">
        {err&&<p className="error-box" role="alert">{err}</p>}
        {res&&<dl className="review"><div><dt>Output</dt><dd className="mono">{res.output}</dd></div>{c.nState>0&&<div><dt>Next state</dt><dd className="mono">{res.state}</dd></div>}<div><dt>Source</dt><dd><Status kind="simulation">Local simulation</Status></dd></div></dl>}
        {live&&<p><Status kind="live"/> Circuit {reg!.circuit}, block {Number(live.block).toLocaleString("en-US")}: output <span className="mono">{live.output}</span>{c.nState>0&&<>, next state <span className="mono">{live.nextState}</span></>}. {res&&live.output===res.output?"Matches the local result.":"Differs from the local result; the chain’s answer counts."}</p>}
      </div>
    </section>
    <section aria-labelledby="spec-h">
      <h2 id="spec-h" className="h3">Specification</h2>
      <dl className="review">
        <div><dt>Shape</dt><dd>{c.nIn} input bits · {c.nOut} output bit{c.nOut>1?"s":""} · {c.nState} LATCH · {c.gateCount.toLocaleString("en-US")} gates{c.children?" (including REF children)":""}</dd></div>
        <div><dt>Inputs</dt><dd className="mono break">{c.fields.map(([k,n])=>`${k}:${n}`).join(", ")}</dd></div>
        {c.children&&<div><dt>REF children</dt><dd>{c.children.map(x=><Link key={x.rule} href={`/library/${x.rule}`} style={{marginRight:12}}>{x.rule}</Link>)}</dd></div>}
        <div><dt>Netlist SHA-256</dt><dd className="mono break">{hash||"…"}</dd></div>
        <div><dt>Provenance</dt><dd>Generated by <span className="mono">protocol/catalog.mjs</span> in this repository (MIT). {reg?<>Byte-identical to mainnet circuit {reg.circuit}.</>:"Not registered on mainnet."}</dd></div>
      </dl>
      {table&&<div className="table-wrap"><table className="evidence-table"><caption>Complete truth table ({table.length} rows, from the empty state)</caption><thead><tr>{c.fields.map(([k])=><th key={k} scope="col">{k}</th>)}<th scope="col">output</th>{c.nState>0&&<th scope="col">next</th>}</tr></thead>
        <tbody>{table.map(({v,r},i)=><tr key={i}>{c.fields.map(([k])=><td key={k} className="num">{v[k]}</td>)}<td className="mono">{r.output}</td>{c.nState>0&&<td className="mono">{r.state}</td>}</tr>)}</tbody></table></div>}
      <div className="cta">
        <button type="button" className="secondary" onClick={()=>download(`${id}.json`,JSON.stringify(config,null,2),"application/json")}>Export configuration</button>
        <button type="button" className="secondary" onClick={()=>download(`${id}.netlist.hex`,c.netlist,"text/plain")}>Export netlist</button>
      </div>
      <details><summary>Inspect netlist bytes ({(c.netlist.length-2)/2} bytes)</summary><pre tabIndex={0} className="mono break">{c.netlist}</pre></details>
    </section>
  </div>;
}
