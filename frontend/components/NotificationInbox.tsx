"use client";
import {useCallback,useEffect,useState} from "react";
import {TAPESEND,checkGate,readInbox,senderLabel,endpointOf,type Gate,type InboxMessage} from "../lib/tapesend";

const explorerTx=(h:string)=>"https://www.okx.com/web3/explorer/xlayer/tx/"+h;
const short=(h:string)=>h.slice(0,10)+"…"+h.slice(-6);
type State={phase:"checking"}|{phase:"disabled";gate:Gate}|{phase:"error";message:string}|{phase:"ready";gate:Gate;messages:InboxMessage[];rpc:string};

/** Public TapeSend notices for the demonstration agreement, read straight from X Layer and checked against the hub's digests. */
export function NotificationInbox(){
  const [state,setState]=useState<State>({phase:"checking"});
  const load=useCallback(async()=>{
    setState({phase:"checking"});
    const gate=await checkGate();
    if(!gate.ok){setState({phase:"disabled",gate});return;}
    let last="";
    for(const rpc of TAPESEND.rpcs){
      try{const messages=await readInbox(rpc);setState({phase:"ready",gate,messages:messages.slice().reverse(),rpc});return;}
      catch(e){last=(e as Error).message.split("\n")[0];}
    }
    setState({phase:"error",message:last||"Could not read the inbox"});
  },[]);
  useEffect(()=>{void load();},[load]);

  return <div className="inbox" aria-live="polite">
    <p className="muted">Recipient endpoint <code>{short(endpointOf(TAPESEND.account))}</code> (the agreement account). Sender: circuit 43’s container <code>{short(TAPESEND.container)}</code>, signed by its holder. These notices are <strong>public</strong>: anyone can read them, and they are not encrypted. They carry no authority over money.</p>
    <p className="callout"><strong>Historical events.</strong> These notices describe events from the completed financial demonstration (6–7 December 2026). They are not current approval requests and do not reflect active agent authority: the agent’s authority is revoked.</p>
    {state.phase==="checking"&&<p role="status">Checking the TapeSend hub implementation on two independent RPC operators…</p>}
    {state.phase==="disabled"&&<p role="alert" className="callout"><strong>TapeSend is disabled.</strong> {state.gate.reason}</p>}
    {state.phase==="error"&&<p role="alert" className="callout">The inbox could not be read: {state.message}. <button type="button" onClick={()=>void load()}>Try again</button></p>}
    {state.phase==="ready"&&<>
      <p className="muted">Hub implementation <code>{short(TAPESEND.acceptedImplementation)}</code> confirmed by {state.gate.reports.length} operators. This implementation is accepted by the owner as a trusted dependency; it is not audited or reproduced from published source.</p>
      {state.messages.length===0
        ?<p className="callout">No notifications have been sent yet. </p>
        :<ol className="inbox-list">{state.messages.map(m=><li key={m.index} className="inbox-item">
          <p className="inbox-meta"><strong>{senderLabel(m)}</strong> · message {m.index} · block {m.blockNumber} · {new Date(m.timestamp*1000).toISOString().slice(0,16).replace("T"," ")} UTC</p>
          {m.kind==="sealed"?<p>Encrypted message. Its contents are not shown here.</p>
            :m.notice?<><h3 className="inbox-subject">{m.notice.subject}</h3><p className="inbox-body">{m.notice.body}</p></>
            :<p>Message in an unrecognized format.</p>}
          <p className="inbox-proof">{m.verified?<span className="accent">Digest verified</span>:<span role="alert">Digest does not match: do not trust this message</span>} <code>{short(m.digest)}</code>{m.txHash&&<> · <a href={explorerTx(m.txHash)} target="_blank" rel="noreferrer">Message transaction</a></>}</p>
        </li>)}</ol>}
      <p><button type="button" onClick={()=>void load()}>Check again</button></p>
    </>}
  </div>;
}
