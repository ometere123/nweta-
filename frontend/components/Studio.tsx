"use client";
import {useState} from "react";
import Link from "next/link";
import {Status} from "./site/Status";
import {packFields} from "../lib/circuit-io";
import {evaluateLive} from "../lib/live-circuits";

// Supported templates only. Each rule mirrors the reference semantics in protocol/catalog.mjs
// exactly; Studio does not compile arbitrary natural language.
type Field={key:string;label:string;kind:"usdc"|"flag"|"time"};
type Template={id:string;name:string;sentence:(v:Record<string,string>)=>string;fields:Field[];defaults:Record<string,string>;rule:(n:Record<string,bigint>)=>boolean;formula:string;live?:{circuit:string;fields:[string,number][]}};
const U=1_000_000n;
const toMicro=(s:string)=>{if(!/^\d+(\.\d{1,6})?$/.test(s.trim()))throw Error("Enter an amount with up to six decimals.");const [w,f=""]=s.trim().split(".");return BigInt(w)*U+BigInt((f+"000000").slice(0,6))};
const templates:Template[]=[
  {id:"C02",name:"Transaction cap",fields:[{key:"amount",label:"Payment",kind:"usdc"},{key:"cap",label:"Cap",kind:"usdc"}],defaults:{amount:"40",cap:"50"},formula:"amount ≤ cap",rule:n=>n.amount<=n.cap,sentence:v=>`No single payment may be more than ${v.cap} USDC.`},
  {id:"C03",name:"Cumulative budget",fields:[{key:"spent",label:"Spent so far",kind:"usdc"},{key:"amount",label:"Payment",kind:"usdc"},{key:"limit",label:"Budget",kind:"usdc"}],defaults:{spent:"70",amount:"20",limit:"100"},formula:"spent + amount ≤ limit (33-bit exact sum)",rule:n=>n.spent+n.amount<=n.limit,sentence:v=>`Total spending may not pass ${v.limit} USDC.`},
  {id:"C04",name:"Protected reserve",fields:[{key:"balance",label:"Balance",kind:"usdc"},{key:"amount",label:"Payment",kind:"usdc"},{key:"reserve",label:"Reserve",kind:"usdc"}],defaults:{balance:"120",amount:"30",reserve:"100"},formula:"amount + reserve ≤ balance",rule:n=>n.amount+n.reserve<=n.balance,sentence:v=>`Always keep at least ${v.reserve} USDC in the account.`},
  {id:"C07",name:"Duplicate guard",fields:[{key:"seen",label:"Already paid",kind:"flag"},{key:"cleared",label:"Owner cleared the repeat",kind:"flag"}],defaults:{seen:"1",cleared:"0"},formula:"¬seen ∨ cleared",rule:n=>n.seen===0n||n.cleared===1n,sentence:()=>"Never pay the same request twice unless I clear it.",live:{circuit:"38",fields:[["seen",1],["cleared",1]]}},
  {id:"C12",name:"Agent allowance",fields:[{key:"used",label:"Agent has spent",kind:"usdc"},{key:"amount",label:"Payment",kind:"usdc"},{key:"allowance",label:"Allowance",kind:"usdc"},{key:"delegated",label:"Agent is delegated",kind:"flag"}],defaults:{used:"1.8",amount:"0.5",allowance:"2",delegated:"1"},formula:"delegated ∧ used + amount ≤ allowance",rule:n=>n.delegated===1n&&n.used+n.amount<=n.allowance,sentence:v=>`My agent may spend up to ${v.allowance} USDC in total.`,live:{circuit:"41",fields:[["used",32],["amount",32],["limit",32]]}},
  {id:"C13",name:"Delegation dates",fields:[{key:"now",label:"Now (unix seconds)",kind:"time"},{key:"starts",label:"Starts",kind:"time"},{key:"ends",label:"Ends",kind:"time"}],defaults:{now:"20",starts:"10",ends:"30"},formula:"starts ≤ now ≤ ends",rule:n=>n.starts<=n.now&&n.now<=n.ends,sentence:()=>"Authority only between the start and end dates."},
  {id:"C09",name:"Cooling off",fields:[{key:"now",label:"Now",kind:"time"},{key:"ready",label:"Ready at",kind:"time"}],defaults:{now:"100",ready:"120"},formula:"ready ≤ now",rule:n=>n.ready<=n.now,sentence:()=>"Wait until the cooling-off time has passed.",live:{circuit:"42",fields:[["amount",32],["limit",32]]}},
];

export function Studio(){
  const [t,setT]=useState(templates[1]);const [v,setV]=useState<Record<string,string>>(templates[1].defaults);
  const [live,setLive]=useState<null|{allowed:boolean;block:string}>(null);const [err,setErr]=useState("");const [busy,setBusy]=useState(false);
  function pick(id:string){const n=templates.find(x=>x.id===id)!;setT(n);setV(n.defaults);setLive(null);setErr("")}
  let numbers:Record<string,bigint>|null=null,local:boolean|null=null,inputErr="";
  try{numbers=Object.fromEntries(t.fields.map(f=>[f.key,f.kind==="usdc"?toMicro(v[f.key]||"0"):BigInt(/^\d+$/.test(v[f.key]||"")?v[f.key]:(()=>{throw Error(`${f.label}: enter a whole number.`)})())]));for(const x of Object.values(numbers))if(x>4294967295n)throw Error("Values must fit in 32 bits (at most 4,294.967295 USDC).");local=t.rule(numbers)}catch(e){inputErr=e instanceof Error?e.message:"Invalid input"}
  async function check(){if(!t.live||!numbers)return;setBusy(true);setErr("");setLive(null);try{
    let values:Record<string,bigint>;
    if(t.id==="C12")values={used:numbers.used,amount:numbers.amount,limit:numbers.allowance};
    else if(t.id==="C09")values={amount:numbers.ready,limit:numbers.now};
    else values=numbers;
    const r=await evaluateLive(t.live.circuit,packFields(t.live.fields,values));let allowed=(parseInt(r.output,16)&1)===1;
    if(t.id==="C12")allowed=allowed&&numbers.delegated===1n;
    setLive({allowed,block:r.block})}catch(e){setErr(e instanceof Error?e.message:"X Layer could not be reached.")}finally{setBusy(false)}}
  return <div className="demo-grid">
    <div><h2 className="h3" id="tpl-h">Start from a template</h2>
      <ul className="scenario-list" aria-labelledby="tpl-h">{templates.map(x=><li key={x.id}><button type="button" aria-pressed={x.id===t.id} onClick={()=>pick(x.id)}><span>{x.name}<small>{x.id}{x.live?` · checkable on mainnet (circuit ${x.live.circuit})`:" · simulation"}</small></span><span aria-hidden>→</span></button></li>)}</ul>
      <p className="muted">These are the supported templates. Studio turns each one into a fixed, deterministic rule; it does not interpret free-form text.</p>
    </div>
    <section className="panel" aria-labelledby="rule-h">
      <h2 id="rule-h" className="h3">{t.name}</h2>
      <p className="verdict-title">{t.sentence(v)}</p>
      <dl className="review"><div><dt>Exact rule</dt><dd className="mono">{t.formula}</dd></div><div><dt>Units</dt><dd>Amounts are whole micro-USDC (one millionth), 32 bits each</dd></div></dl>
      <form onSubmit={e=>e.preventDefault()}><fieldset><legend>Try it with values</legend><div className="field-grid">{t.fields.map(f=>f.kind==="flag"?<label key={f.key} className="check"><input type="checkbox" checked={v[f.key]==="1"} onChange={e=>{setV(x=>({...x,[f.key]:e.target.checked?"1":"0"}));setLive(null)}}/> {f.label}</label>:<label key={f.key} htmlFor={"s-"+f.key}>{f.label}{f.kind==="usdc"?" (USDC)":""}<input id={"s-"+f.key} inputMode={f.kind==="usdc"?"decimal":"numeric"} value={v[f.key]} onChange={e=>{setV(x=>({...x,[f.key]:e.target.value}));setLive(null)}}/></label>)}</div></fieldset></form>
      <div aria-live="polite">{inputErr?<p className="error-box" role="alert">{inputErr}</p>:<div className={"verdict "+(local?"is-allowed":"is-refused")}><Status kind={local?"allowed":"refused"}/> <Status kind="simulation">Simulated in your browser</Status></div>}</div>
      {t.live&&!inputErr&&<><button type="button" className="secondary" disabled={busy} aria-busy={busy} onClick={()=>void check()}>{busy?"Asking X Layer…":`Check on mainnet with circuit ${t.live.circuit}`}</button>
        {live&&<div className={"verdict "+(live.allowed?"is-allowed":"is-refused")}><Status kind={live.allowed?"allowed":"refused"}/> <Status kind="live"/><p className="muted">Circuit {t.live.circuit}, block {Number(live.block).toLocaleString("en-US")}. {live.allowed===local?"Matches the simulation.":"Differs from the simulation; the chain’s answer counts."}</p></div>}
        {err&&<p className="error-box" role="alert">{err}</p>}</>}
      <details><summary>Use this rule in code</summary><pre tabIndex={0}><code>{`node protocol/cli.mjs simulate ${t.id} '${JSON.stringify(numbers?Object.fromEntries(Object.entries(numbers).map(([k,x])=>[k,Number(x)])):{})}'`}</code></pre></details>
    </section>
    <p className="muted" style={{gridColumn:"1/-1"}}>For every primitive, including multi-output rules, use the full <a href="/protocol/index.html">policy lab</a>, or browse the <Link href="/library">Library</Link>.</p>
  </div>;
}
