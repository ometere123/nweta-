"use client";
import {useEffect,useRef,useState} from "react";
import type {Contact} from "./model";
import {hasExplicitCurrency,pickRecordingFormat} from "./recording";

export type Intent={recipient:string;amount:string;currency:string};
type Api=(path:string,body?:unknown,method?:string)=>Promise<any>;
type Recognition={lang:string;interimResults:boolean;continuous:boolean;start():void;stop():void;abort():void;onresult:((e:any)=>void)|null;onerror:((e:any)=>void)|null;onend:(()=>void)|null};

const words:Record<string,string>={naira:"NGN",naijas:"NGN",dollar:"USD",dollars:"USD",usd:"USD",pound:"GBP",pounds:"GBP",gbp:"GBP",euro:"EUR",euros:"EUR",eur:"EUR",cedi:"GHS",cedis:"GHS",ghs:"GHS",ngn:"NGN"};
/** Deterministic, local reading of a payment instruction. It never authorises anything. */
export function parseInstruction(text:string,fallback:string):Intent|null{
  const t=text.trim().replace(/,(?=\d{3}\b)/g,"");
  const m=t.match(/\b(?:send|pay|give|transfer)\s+(?:(\d+(?:\.\d+)?)\s*([a-z]+)?|([a-z]+)\s*(\d+(?:\.\d+)?))\s+(?:to\s+)(.+?)[.!]?$/i);
  if(!m)return null;
  const amount=m[1]||m[4];const unit=(m[2]||m[3]||"").toLowerCase();
  return {amount,currency:words[unit]||fallback,recipient:m[5].trim()};
}

export function Voice({signedIn,api,transcribe,contacts,defaultCurrency,speakBack,onIntent}:{signedIn:boolean;api:Api;transcribe:(audio:Blob)=>Promise<string>;contacts:Contact[];defaultCurrency:string;speakBack:boolean;onIntent:(i:Intent)=>void}){
  const [text,setText]=useState("");const [interim,setInterim]=useState("");
  const [state,setState]=useState<"idle"|"listening"|"recording"|"transcribing"|"understanding">("idle");
  const [error,setError]=useState("");const [intent,setIntent]=useState<Intent|null>(null);
  const [native,setNative]=useState(false);
  const rec=useRef<Recognition|null>(null);const media=useRef<MediaRecorder|null>(null);const stream=useRef<MediaStream|null>(null);const cancelled=useRef(false);
  const live=useRef<HTMLParagraphElement>(null);
  useEffect(()=>{setNative(typeof window!=="undefined"&&("SpeechRecognition" in window||"webkitSpeechRecognition" in window))},[]);
  useEffect(()=>()=>{rec.current?.abort();stream.current?.getTracks().forEach(t=>t.stop())},[]);

  function listen(){
    setError("");setIntent(null);
    const Ctor=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;
    if(!Ctor){setError("Speech recognition isn’t available in this browser. Please type your instruction.");return}
    const r:Recognition=new Ctor();r.lang="en-US";r.interimResults=true;r.continuous=false;
    let finalText="";
    r.onresult=e=>{let partial="";for(let i=e.resultIndex;i<e.results.length;i++){const s=e.results[i][0].transcript;if(e.results[i].isFinal)finalText+=s;else partial+=s}setInterim(partial);if(finalText)setText(finalText.trim())};
    r.onerror=e=>{const code=e?.error;setError(code==="not-allowed"||code==="service-not-allowed"?"Microphone access was blocked. Allow it in your browser settings, or type instead.":code==="no-speech"?"We didn’t hear anything. Try again, closer to the microphone.":code==="network"?"Your browser’s speech service couldn’t be reached. Type instead, or try again.":"Listening stopped. You can try again or type.")};
    r.onend=()=>{setState("idle");setInterim("")};
    rec.current=r;setState("listening");
    try{r.start()}catch{setState("idle");setError("Couldn’t start listening. Try again.")}
  }
  function release(){stream.current?.getTracks().forEach(t=>t.stop());stream.current=null}
  async function record(){
    setError("");setIntent(null);cancelled.current=false;
    if(typeof MediaRecorder==="undefined"||!navigator.mediaDevices?.getUserMedia){setError("Recording isn’t available in this browser. Use “Listen” or type instead.");return}
    let s:MediaStream;
    try{s=await navigator.mediaDevices.getUserMedia({audio:true})}catch{setError("Microphone access was blocked or isn’t available. Type your instruction instead.");return}
    stream.current=s;
    let r:MediaRecorder;
    try{const mimeType=pickRecordingFormat(t=>MediaRecorder.isTypeSupported(t));r=mimeType?new MediaRecorder(s,{mimeType}):new MediaRecorder(s)}
    catch{release();setError("Recording couldn’t start in this browser. Use “Listen” or type instead.");return}
    media.current=r;const chunks:Blob[]=[];let failed=false;
    const timer=setTimeout(()=>{if(r.state==="recording")r.stop()},30000);
    r.ondataavailable=e=>{if(e.data&&e.data.size>0)chunks.push(e.data)};
    r.onerror=()=>{failed=true;if(r.state!=="inactive")r.stop()};
    r.onstop=async()=>{clearTimeout(timer);release();media.current=null;
      if(cancelled.current){setState("idle");return}
      if(failed){setError("Recording stopped because of a microphone error. Try again or type.");setState("idle");return}
      // The recorder's own type is authoritative; never relabel the bytes.
      const blob=new Blob(chunks,{type:(r.mimeType||chunks[0]?.type||"")});
      if(blob.size===0){setError("Nothing was recorded. Try again, closer to the microphone, or type.");setState("idle");return}
      setState("transcribing");
      try{setText(await transcribe(blob))}catch(e){setError(e instanceof Error&&e.message?e.message:"Transcription failed. Your recording was not kept. Try again or type.")}finally{setState("idle")}};
    try{r.start();setState("recording")}catch{clearTimeout(timer);release();setError("Recording couldn’t start. Try again or type.")}
  }
  function stop(){if(state==="listening")rec.current?.stop();if(state==="recording"&&media.current?.state==="recording")media.current.stop()}
  function cancel(){cancelled.current=true;rec.current?.abort();if(media.current&&media.current.state!=="inactive")media.current.stop();release();setInterim("");setState("idle")}

  async function understand(){
    setError("");setIntent(null);
    if(!text.trim()){setError("Say or type an instruction first, for example “Pay 5000 naira to Amara”.");return}
    if(!hasExplicitCurrency(text)){setError("Which currency? Say or type it, for example “Pay 5000 naira to Amara”. Nweta won’t guess the currency of a payment.");return}
    setState("understanding");
    try{
      let i:Intent|null=null;
      if(signedIn){try{const x=await api("/v1/voice/interpret",{text,locale:"en"});if(x.intent==="send_money")i={recipient:x.recipient,amount:String(x.amount),currency:x.currency};else{setError(x.reason||"We couldn’t find who to pay and how much. Try “Pay 20 dollars to Chidi”.");return}}catch{i=parseInstruction(text,defaultCurrency)}}
      else i=parseInstruction(text,defaultCurrency);
      if(!i){setError("We couldn’t find who to pay and how much. Try “Pay 20 dollars to Chidi”.");return}
      setIntent(i);
      if(speakBack&&"speechSynthesis" in window){const u=new SpeechSynthesisUtterance(`I heard: pay ${i.amount} ${i.currency} to ${i.recipient}. Please check before you continue.`);speechSynthesis.cancel();speechSynthesis.speak(u)}
    }finally{setState(s=>s==="understanding"?"idle":s)}
  }
  const known=intent&&contacts.find(c=>c.name.toLowerCase()===intent.recipient.toLowerCase());
  const busy=state!=="idle";
  return <div className="voice">
    <div className="voice-controls" role="group" aria-label="Voice input">
      {state==="listening"||state==="recording"?<>
        <p className="recording" role="status" ref={live}><span className="rec-mark" aria-hidden/>{state==="listening"?"Listening…":"Recording (up to 30 seconds)…"}</p>
        <button type="button" onClick={stop}>Stop</button><button type="button" className="secondary" onClick={cancel}>Cancel</button>
      </>:<>
        {native&&<button type="button" onClick={listen} disabled={busy}>Listen</button>}
        {signedIn&&<button type="button" className={native?"secondary":undefined} onClick={()=>void record()} disabled={busy}>Record</button>}
        {!native&&!signedIn&&<p className="muted">Voice input isn’t available in this browser, so type your instruction below.</p>}
      </>}
    </div>
    {interim&&<p className="interim" aria-live="polite">{interim}</p>}
    <label htmlFor="instruction">What you said (you can edit this)<textarea id="instruction" value={text} onChange={e=>{setText(e.target.value);setIntent(null)}} placeholder="Pay 5000 naira to Amara"/></label>
    <button type="button" onClick={()=>void understand()} disabled={busy||!text.trim()} aria-busy={state==="understanding"}>{state==="understanding"?"Reading your instruction…":state==="transcribing"?"Transcribing…":"Understand this"}</button>
    {error&&<p className="error-box" role="alert">{error}</p>}
    {intent&&<section className="panel" aria-labelledby="heard"><h2 id="heard" className="h3">Here’s what we understood</h2>
      <dl className="review"><div><dt>Pay</dt><dd>{intent.recipient}{known?<small>Saved contact</small>:<small>Not a saved contact. Check carefully, or use an address.</small>}</dd></div><div><dt>Amount</dt><dd className="num">{intent.amount} {intent.currency}</dd></div></dl>
      <p className="muted">This only fills in the payment form. You will review the exact payment next, and nothing is sent until you confirm.</p>
      <div className="actions-row"><button type="button" onClick={()=>onIntent(intent)}>Review this payment</button><button type="button" className="secondary" onClick={()=>setIntent(null)}>That’s not right</button></div>
    </section>}
    <details className="privacy-note"><summary>How voice is handled</summary>
      <p><strong>Listen</strong> uses your browser’s own speech recognition. Some browsers, including Chrome, send the audio to their provider’s servers to transcribe it. Nweta never receives the audio.</p>
      <p><strong>Record</strong> (when you’re signed in, and once switched on) sends up to 30 seconds of audio to Nweta’s transcription service, which isn’t kept after transcription.</p>
      <p>Speech never authorises a payment. English is supported now; other languages and dialects haven’t been validated.</p>
    </details>
  </div>;
}
