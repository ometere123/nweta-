"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {packFields} from "../lib/circuit-io";
import {evaluateLive,liveCircuits,type Evaluation} from "../lib/live-circuits";
import {explain,scenarios,usdc,type Scenario} from "../lib/scenarios";
import {Status} from "./site/Status";

const root=liveCircuits.find(c=>c.id==="43")!;
const explorer="https://www.oklink.com/xlayer/address/0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355";

export function ScenarioPlayer({compact=false}:{compact?:boolean}){
  const list=useMemo(()=>scenarios(),[]);
  const shown=compact?list.filter(s=>["agent-ok","agent-over","brake-held"].includes(s.id)):list;
  const [active,setActive]=useState<Scenario>(shown[0]);
  const [state,setState]=useState<"idle"|"loading"|"done"|"error">("idle");
  const [result,setResult]=useState<Evaluation|null>(null);const [error,setError]=useState("");
  const abort=useRef<AbortController|null>(null);
  // Inputs depend on the current time, so they render after mount to keep hydration exact.
  const [mounted,setMounted]=useState(false);useEffect(()=>setMounted(true),[]);
  const local=explain(active);
  const inputs=packFields(root.fields,active.values as unknown as Record<string,bigint>);
  const state0=active.priorBrake?"0x01":"0x00";

  async function run(s=active){
    abort.current?.abort();const ac=new AbortController();abort.current=ac;
    setState("loading");setError("");setResult(null);
    try{const r=await evaluateLive("43",packFields(root.fields,s.values as unknown as Record<string,bigint>),s.priorBrake?"0x01":"0x00",ac.signal);setResult(r);setState("done")}
    catch(e){if(ac.signal.aborted)return;setError(e instanceof Error?e.message:"X Layer could not be reached.");setState("error")}
  }
  function choose(s:Scenario){setActive(s);void run(s)}

  const out=result?parseInt(result.output,16):0;
  const chainAllowed=(out&1)===1;const brakeAfter=result?.nextState==="0x01";
  const agrees=result?chainAllowed===local.allowed&&brakeAfter===local.brakeAfter:true;
  const verdict=!result?null:chainAllowed?(local.held?"Allowed by the rules, held for the approver’s signature":"Allowed"):"Refused";

  return <div className={compact?"player compact":"player demo-grid"}>
    <div>
      {!compact&&<h2 className="h3" id="scenarios-h">Choose a situation</h2>}
      <ul className="scenario-list" aria-labelledby={compact?undefined:"scenarios-h"} aria-label={compact?"Example situations":undefined}>
        {shown.map(s=><li key={s.id}><button type="button" aria-pressed={s.id===active.id} onClick={()=>choose(s)}><span>{s.title}<small>{s.who==="agent"?"An AI agent acting for someone":"A person acting for themselves"}</small></span><span aria-hidden>→</span></button></li>)}
      </ul>
    </div>
    <section className="panel" aria-labelledby="scenario-title" aria-busy={state==="loading"}>
      <h2 className="h3" id="scenario-title">{active.title}</h2>
      <p>{active.story}</p>
      <ol className="trace" aria-label="What the agreement checks">
        {local.checks.map(c=><li key={c.label} className={state==="done"?(c.pass?"pass":"fail"):undefined}><span className="mark" aria-hidden>{state==="done"?(c.pass?"✓":"✕"):"·"}</span><span><strong>{c.label}</strong><small>{c.detail}</small></span><span className="sr-only">{state==="done"?(c.pass?"passed":"failed"):""}</span></li>)}
      </ol>
      {state!=="done"&&<button type="button" onClick={()=>void run()} disabled={state==="loading"} aria-busy={state==="loading"}>{state==="loading"?"Asking X Layer mainnet…":"Ask X Layer mainnet"}</button>}
      <div aria-live="polite">
        {state==="error"&&<div className="error-box" role="alert">{error} The circuit wasn’t reached, so no decision is shown. <button type="button" className="link-button" onClick={()=>void run()}>Try again</button></div>}
        {result&&<div className={"verdict "+(chainAllowed?"is-allowed":"is-refused")}>
          <Status kind={chainAllowed?"allowed":"refused"}/> <Status kind="live"/>
          <p className="verdict-title">{verdict}.</p>
          <p>{active.lesson}</p>
          <p className="muted">Brake after this decision: <strong>{brakeAfter?"on (latched)":"off"}</strong>.</p>
          {!agrees&&<p className="error-box">The chain’s answer differs from the explanation above. The chain’s decision is the one that counts; please report this.</p>}
          {!compact&&<button type="button" className="secondary small" onClick={()=>void run()}>Ask again</button>}
        </div>}
      </div>
      <details><summary>Show technical view</summary>
        <dl className="review">
          <div><dt>Circuit</dt><dd>43 · agreement root on the TapeOut processor (<a href={explorer} target="_blank" rel="noreferrer">explorer</a>)</dd></div>
          <div><dt>Call</dt><dd className="mono">step(43, {state0}, inputs) via eth_call</dd></div>
          <div><dt>Inputs (197 bits)</dt><dd className="mono break">{mounted?inputs:"…"}</dd></div>
          <div><dt>Fields</dt><dd className="mono break">{!mounted?"…":Object.entries(active.values).map(([k,v])=>`${k}=${["used","amount","allowance"].includes(k)?usdc(v as bigint)+" USDC":String(v)}`).join(", ")}</dd></div>
          {result&&<><div><dt>Output</dt><dd className="mono">{result.output} (bit 0 paymentAllowed, bit 1 brakeAllows)</dd></div><div><dt>Next state</dt><dd className="mono">{result.nextState} (brakeLatched)</dd></div><div><dt>Block</dt><dd className="mono">{Number(result.block).toLocaleString("en-US")}</dd></div></>}
        </dl>
      </details>
      <p className="muted small-print">A read-only evaluation: it moves no money and changes no account or on-chain state. Settlement is currently switched off.</p>
    </section>
  </div>;
}
