"use client";
import {useEffect,useState} from "react";
import {isAddress} from "viem";
import {Status} from "../site/Status";
import {packFields} from "../../lib/circuit-io";
import {evaluateLive,liveCircuits} from "../../lib/live-circuits";

type Api=(path:string,body?:unknown,method?:string)=>Promise<any>;
export type Terms={kind:"agent"|"personal"|"family"|"business";agent?:string;approver?:string;recipient?:string;task:string;budget:string;cap:string;reserve:string;approvalThreshold:string;allowance:string;starts:string;ends:string};
type Draft={id:string;title:string;terms:Terms;updated_at:string;local?:boolean};

const MAX32=4294967295n;
/** Decimal USDC text to exact micro-USDC (uint32). Throws on anything inexact or out of range. */
export function micro(text:string,label:string){const t=text.trim();if(!/^\d+(\.\d{1,6})?$/.test(t))throw Error(`${label}: enter a USDC amount with up to six decimals.`);const [w,f=""]=t.split(".");const v=BigInt(w)*1_000_000n+BigInt((f+"000000").slice(0,6));if(v>MAX32)throw Error(`${label}: the most an agreement can hold is 4,294.967295 USDC.`);return v}
const usdc=(m:string)=>{const v=BigInt(m||"0");const f=(v%1_000_000n).toString().padStart(6,"0").replace(/0+$/,"");return (v/1_000_000n).toString()+(f?"."+f:"")};
const day=(unix:string)=>unix?new Date(Number(unix)*1000).toISOString().slice(0,10):"";
const unixOf=(d:string)=>String(Math.floor(new Date(d+"T00:00:00Z").getTime()/1000));
const LOCAL="nweta-agreement-drafts";

const blank=()=>{const now=Math.floor(Date.now()/86400000)*86400;return {title:"Research assistant, one week",kind:"agent" as Terms["kind"],agent:"",approver:"",recipient:"",task:"Pay the agreed research vendor for summaries",budget:"5",cap:"1",reserve:"0.5",approvalThreshold:"0.25",allowance:"2",start:day(String(now)),end:day(String(now+7*86400))}};

export function Drafts({signedIn,auth,login,api,databaseReady}:{signedIn:boolean;auth:boolean;login:()=>void;api:Api;databaseReady:boolean}){
  const [form,setForm]=useState(blank);const [editing,setEditing]=useState<string|undefined>();
  const [drafts,setDrafts]=useState<Draft[]>([]);const [state,setState]=useState<"loading"|"ready"|"error">("loading");
  const [msg,setMsg]=useState("");const [err,setErr]=useState("");const [busy,setBusy]=useState(false);
  const [testAmount,setTestAmount]=useState("0.5");const [testUsed,setTestUsed]=useState("1.6");const [decision,setDecision]=useState<null|{allowed:boolean;brake:boolean;block:string;reasons:string[]}>(null);
  const remote=signedIn&&databaseReady;
  const set=(k:keyof ReturnType<typeof blank>)=>(e:{target:{value:string}})=>setForm(f=>({...f,[k]:e.target.value}));

  async function load(){setState("loading");try{if(remote){const x=await api("/v1/agreements/drafts");setDrafts(x.drafts)}else setDrafts(JSON.parse(localStorage.getItem(LOCAL)||"[]"));setState("ready")}catch(e){setState("error");setErr(e instanceof Error?e.message:"Drafts could not be loaded.")}}
  useEffect(()=>{void load()},[remote]); // eslint-disable-line react-hooks/exhaustive-deps

  function terms():Terms{
    for(const [k,label] of [["agent","Agent address"],["approver","Approver address"],["recipient","Payee address"]] as const){const v=form[k].trim();if(v&&!isAddress(v))throw Error(`${label} is not a valid X Layer address.`)}
    const budget=micro(form.budget,"Budget"),cap=micro(form.cap,"Most per payment"),reserve=micro(form.reserve,"Reserve"),threshold=micro(form.approvalThreshold,"Approval above"),allowance=micro(form.allowance,"Agent allowance");
    if(cap===0n||budget===0n||allowance===0n)throw Error("Budget, most per payment and allowance must be more than zero.");
    if(cap>budget)throw Error("Most per payment can’t be more than the total budget.");
    if(cap+reserve>MAX32)throw Error("Most per payment plus reserve is too large.");
    if(!form.start||!form.end||form.start>=form.end)throw Error("The agreement must end after it starts.");
    return {kind:form.kind,...(form.agent?{agent:form.agent}:{}),...(form.approver?{approver:form.approver}:{}),...(form.recipient?{recipient:form.recipient}:{}),task:form.task.trim(),budget:String(budget),cap:String(cap),reserve:String(reserve),approvalThreshold:String(threshold),allowance:String(allowance),starts:unixOf(form.start),ends:unixOf(form.end)};
  }
  async function save(){setBusy(true);setErr("");setMsg("");try{const t=terms();const title=form.title.trim()||"Untitled agreement";
    if(remote){const x=await api("/v1/agreements/drafts",{...(editing?{id:editing}:{}),title,terms:t});setEditing(x.id);setMsg("Draft saved to your account.")}
    else{const list:Draft[]=JSON.parse(localStorage.getItem(LOCAL)||"[]");const id=editing||crypto.randomUUID();const next=[{id,title,terms:t,updated_at:new Date().toISOString(),local:true},...list.filter(d=>d.id!==id)].slice(0,20);localStorage.setItem(LOCAL,JSON.stringify(next));setEditing(id);setMsg("Draft saved on this device.")}
    await load()}catch(e){setErr(e instanceof Error?e.message:"Couldn’t save the draft.")}finally{setBusy(false)}}
  async function remove(id:string){setBusy(true);setErr("");try{if(remote)await api("/v1/agreements/drafts/"+id,undefined,"DELETE");else localStorage.setItem(LOCAL,JSON.stringify(drafts.filter(d=>d.id!==id)));if(editing===id)setEditing(undefined);await load();setMsg("Draft deleted.")}catch(e){setErr(e instanceof Error?e.message:"Couldn’t delete.")}finally{setBusy(false)}}
  function open(d:Draft){const t=d.terms;setEditing(d.id);setForm({title:d.title,kind:t.kind,agent:t.agent||"",approver:t.approver||"",recipient:t.recipient||"",task:t.task,budget:usdc(t.budget),cap:usdc(t.cap),reserve:usdc(t.reserve),approvalThreshold:usdc(t.approvalThreshold),allowance:usdc(t.allowance),start:day(t.starts),end:day(t.ends)});setDecision(null);window.scrollTo({top:0})}

  async function test(){setBusy(true);setErr("");setDecision(null);try{const t=terms();const amount=micro(testAmount,"Test payment"),used=micro(testUsed,"Already spent");const now=BigInt(Math.floor(Date.now()/1000));
    const root=liveCircuits.find(c=>c.id==="43")!;
    const values={used,amount,allowance:BigInt(t.allowance),delegated:1n,now,starts:BigInt(t.starts),ends:BigInt(t.ends),seen:0n,cleared:0n,violation:0n,reset:0n};
    const r=await evaluateLive("43",packFields(root.fields,values as any));const out=parseInt(r.output,16);
    const reasons:string[]=[];if(used+amount>BigInt(t.allowance))reasons.push("It would take the agent past its allowance.");if(now<BigInt(t.starts))reasons.push("The agreement hasn’t started yet.");if(now>BigInt(t.ends))reasons.push("The agreement has ended.");
    setDecision({allowed:(out&1)===1,brake:(out&2)===2,block:r.block,reasons})}catch(e){setErr(e instanceof Error?e.message:"The live check failed. Try again.")}finally{setBusy(false)}}

  return <div className="drafts">
    {!signedIn&&<p className="callout">{auth?<>Drafts are saved on this device. <button type="button" className="link-button" onClick={login}>Sign in</button> to keep them with your account.</>:"Drafts are saved on this device until accounts open."}</p>}
    {signedIn&&!databaseReady&&<p className="callout">Your account is signed in, but the drafts service isn’t connected yet, so drafts are saved on this device for now.</p>}
    <form className="agreement-form" onSubmit={e=>{e.preventDefault();void save()}}>
      <fieldset><legend>The agreement</legend>
        <label htmlFor="d-title">Name<input id="d-title" value={form.title} onChange={set("title")} maxLength={120}/></label>
        <label htmlFor="d-kind">Who acts within it<select id="d-kind" value={form.kind} onChange={set("kind")}><option value="agent">An AI agent</option><option value="personal">Me, with my own limits</option><option value="family">A family member</option><option value="business">A colleague or team</option></select></label>
        <label htmlFor="d-task">What the money is for<textarea id="d-task" value={form.task} onChange={set("task")} maxLength={500} aria-describedby="d-task-h"/><small id="d-task-h">Written in plain words. When deployed, its fingerprint is fixed in the agreement so the scope can’t change quietly.</small></label>
      </fieldset>
      <fieldset><legend>Limits, in USDC</legend><div className="field-grid">
        <label htmlFor="d-budget">Total budget<input id="d-budget" inputMode="decimal" value={form.budget} onChange={set("budget")}/></label>
        <label htmlFor="d-cap">Most per payment<input id="d-cap" inputMode="decimal" value={form.cap} onChange={set("cap")}/></label>
        <label htmlFor="d-allow">Agent allowance<input id="d-allow" inputMode="decimal" value={form.allowance} onChange={set("allowance")}/></label>
        <label htmlFor="d-thr">Ask the approver above<input id="d-thr" inputMode="decimal" value={form.approvalThreshold} onChange={set("approvalThreshold")}/></label>
        <label htmlFor="d-res">Always keep in reserve<input id="d-res" inputMode="decimal" value={form.reserve} onChange={set("reserve")}/></label>
      </div></fieldset>
      <fieldset><legend>When</legend><div className="field-grid">
        <label htmlFor="d-start">Starts<input id="d-start" type="date" value={form.start} onChange={set("start")}/></label>
        <label htmlFor="d-end">Ends<input id="d-end" type="date" value={form.end} onChange={set("end")}/></label>
      </div></fieldset>
      <fieldset><legend>People and addresses (optional for a draft)</legend><div className="field-grid">
        <label htmlFor="d-agent">Agent address<input id="d-agent" value={form.agent} onChange={set("agent")} placeholder="0x…"/></label>
        <label htmlFor="d-appr">Approver address<input id="d-appr" value={form.approver} onChange={set("approver")} placeholder="0x…"/></label>
        <label htmlFor="d-rec">Only payee<input id="d-rec" value={form.recipient} onChange={set("recipient")} placeholder="0x…"/></label>
      </div></fieldset>
      <div className="actions-row"><button type="submit" disabled={busy} aria-busy={busy}>{editing?"Save changes":"Save draft"}</button>{editing&&<button type="button" className="secondary" onClick={()=>{setEditing(undefined);setForm(blank());setDecision(null)}}>New draft</button>}</div>
    </form>
    <section className="panel" aria-labelledby="test-h"><h2 id="test-h" className="h3">Test these terms against the live rule</h2>
      <p>Ask the agreement circuit registered on X Layer mainnet (circuit 43) whether one agent payment would be allowed today. This is a read-only check: it moves no money and changes nothing on-chain.</p>
      <div className="field-grid"><label htmlFor="t-used">Agent has already spent (USDC)<input id="t-used" inputMode="decimal" value={testUsed} onChange={e=>setTestUsed(e.target.value)}/></label><label htmlFor="t-amt">Next payment (USDC)<input id="t-amt" inputMode="decimal" value={testAmount} onChange={e=>setTestAmount(e.target.value)}/></label></div>
      <button type="button" className="secondary" disabled={busy} aria-busy={busy} onClick={()=>void test()}>{busy?"Asking X Layer…":"Check on mainnet"}</button>
      <div aria-live="polite">{decision&&<div className={"verdict "+(decision.allowed?"is-allowed":"is-refused")}><Status kind={decision.allowed?"allowed":"refused"}/><p className="verdict-title">{decision.allowed?"This payment would be allowed.":"This payment would be refused."}</p>{!decision.allowed&&<ul>{decision.reasons.map(r=><li key={r}>{r}</li>)}</ul>}<p className="muted">Decided by circuit 43 on X Layer mainnet at block {Number(decision.block).toLocaleString("en-US")}. Per-payment caps, reserve and approvals are enforced by the agreement account itself; that account is <Status kind="not-deployed"/>.</p></div>}</div>
    </section>
    {err&&<p className="error-box" role="alert">{err}</p>}{msg&&<p className="callout" role="status">{msg}</p>}
    <h2 className="h3">Your drafts</h2>
    {state==="loading"?<p role="status">Loading drafts…</p>:state==="error"?<p className="error-box" role="alert">Drafts couldn’t be loaded. <button type="button" className="link-button" onClick={()=>void load()}>Try again</button></p>:drafts.length?<ul className="rows">{drafts.map(d=><li key={d.id} className="row"><span>{d.title}<small><Status kind="draft"/> {usdc(d.terms.budget)} USDC budget · ends {day(d.terms.ends)}{d.local?" · this device":""}</small></span><span className="row-actions"><button type="button" className="secondary small" onClick={()=>open(d)}>Open<span className="sr-only"> {d.title}</span></button><button type="button" className="secondary small" disabled={busy} onClick={()=>void remove(d.id)}>Delete<span className="sr-only"> {d.title}</span></button></span></li>)}</ul>:<p className="empty">No drafts yet. Fill in the terms above and save.</p>}
    <p className="muted">Deploying an agreement and funding it with USDC opens after the agreement contracts are deployed and approved. Saving a draft never deploys or spends anything.</p>
  </div>;
}
