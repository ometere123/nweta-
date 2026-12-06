"use client";
// Connect your agent: dedicated signer, agreement, client configuration and live readiness.
// The browser never generates, stores or receives an agent key. Keys are created by the CLI into an
// encrypted keystore, and payments are signed by the operator's local @nweta/signer session.
import {useEffect,useMemo,useState} from "react";
// @ts-ignore: vendored, byte-identical copy of protocol/agreement.mjs
import {inspectAgreement} from "../lib/engine/agreement.mjs";
import {MAINNET_RPC,OFFICIAL_ACCOUNTS} from "../lib/official";

const HOSTED_MCP="https://nweta-api.delealufejoel.workers.dev/mcp";
const X402="https://nweta-api.delealufejoel.workers.dev/v1/x402/report";
const USDC="0xB6CEceAB302E2E4948951eE7843FC24E92933061";
// Proposal A's predicted account (not deployed until Stage 3 is approved and verified).
const PROPOSED_ACCOUNT="0xa10Ee1fDCB412e5e5B65C79644A1FAA248E741e2";
const GAS={accept:46_629n,payment:6_200_000n};
// @nweta/signer 0.1.0 is published (registry tarball SHA-256 adfb1e67…c843, identical to the reviewed archive).
const SIGNER_PUBLISHED=true;
const isAddr=(a:string)=>/^0x[0-9a-fA-F]{40}$/.test(a.trim());
type S={account:string;agent:string;terms:string;taskScope:string;agentRecipient:string;config:Record<string,string>;accepted:boolean;revoked:boolean;closed:boolean;agentSpent:string;agentBrake:string};
const usdc=(m:string|bigint)=>(Number(m)/1e6).toLocaleString("en-US",{maximumFractionDigits:6});
const okb=(w:bigint)=>(Number(w)/1e18).toFixed(6);
async function rpc(method:string,params:unknown[]){
  const r=await fetch(MAINNET_RPC,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})});
  const j=await r.json();if(j.error)throw Error(j.error.message);return j.result;
}

const CLIENTS=["Claude Code","Claude Desktop","Cursor","OpenAI Agents SDK","LangGraph","Custom SDK"] as const;
type Client=typeof CLIENTS[number];

function configs(account:string,agent:string,terms:string):Record<Client,{file?:string;lang:string;text:string;note:string}>{
  const mcp={mcpServers:{"nweta-signer":{command:"npx",args:["-y","@nweta/signer@0.1.0","mcp"]},"nweta":{type:"http",url:HOSTED_MCP}}};
  const cursor={mcpServers:{"nweta-signer":{command:"npx",args:["-y","@nweta/signer@0.1.0","mcp"]},"nweta":{url:HOSTED_MCP}}};
  return {
    "Claude Code":{lang:"powershell",note:"Run in the project where your agent works. The signer server holds no key: it only asks your running session.",
      text:`claude mcp add nweta-signer -- npx -y @nweta/signer@0.1.0 mcp\nclaude mcp add --transport http nweta ${HOSTED_MCP}\nclaude mcp list`},
    "Claude Desktop":{file:"claude_desktop_config.json",lang:"json",note:"Merge into Settings → Developer → Edit config, then restart Claude Desktop. The hosted entry needs a build with remote MCP support; otherwise use Settings → Connectors.",
      text:JSON.stringify({mcpServers:{"nweta-signer":mcp.mcpServers["nweta-signer"]}},null,2)},
    "Cursor":{file:"mcp.json",lang:"json",note:"Save as .cursor/mcp.json in your project (or ~/.cursor/mcp.json).",text:JSON.stringify(cursor,null,2)},
    "OpenAI Agents SDK":{file:"nweta-openai-agent.mjs",lang:"js",note:"npm install @nweta/tools @nweta/signer @openai/agents zod. Uses OPENAI_API_KEY (metered). The OpenAI integration inherits a tar advisory; see the release notes.",
      text:`import {Agent,run,tool} from "@openai/agents";\nimport {z} from "zod";\nimport {connectSigner} from "@nweta/signer";\n\nconst signer=connectSigner(); // asks your running nweta-signer session; no key here\nconst pay=tool({name:"pay_agreement_recipient",description:"Pay the agreement's fixed payout under its task. Refusals are final.",\n  parameters:z.object({amount:z.string().regex(/^\\d+(\\.\\d{1,6})?$/),idempotencyKey:z.string().min(8)}),\n  execute:async({amount,idempotencyKey})=>JSON.stringify(await signer.pay({amount,id:idempotencyKey}))});\nconst status=tool({name:"signer_status",description:"Remaining session budget and agreement",parameters:z.object({}),execute:async()=>JSON.stringify(await signer.status())});\n\nconst agent=new Agent({name:"Nweta agent",instructions:"Pay only for the task in agreement ${account}. Check signer_status first.",tools:[status,pay]});\nconsole.log((await run(agent,process.argv[2]??"Pay 0.03 USDC for today's report delivery.")).finalOutput);`},
    "LangGraph":{file:"nweta-langgraph.mjs",lang:"js",note:"npm install @nweta/signer @langchain/langgraph @langchain/core zod. Add your own chat model node; the payment node only asks the session.",
      text:`import {StateGraph,Annotation,START,END} from "@langchain/langgraph";\nimport {connectSigner} from "@nweta/signer";\n\nconst signer=connectSigner();\nconst State=Annotation.Root({amount:Annotation(),id:Annotation(),result:Annotation()});\nconst graph=new StateGraph(State)\n  .addNode("check",async()=>({result:await signer.status()}))\n  .addNode("pay",async s=>({result:await signer.pay({amount:s.amount,id:s.id})}))\n  .addEdge(START,"check").addEdge("check","pay").addEdge("pay",END).compile();\nconsole.log(await graph.invoke({amount:"0.03",id:"order-2026-0001"}));`},
    "Custom SDK":{file:"nweta-agent.mjs",lang:"js",note:"npm install @nweta/policy-sdk @nweta/signer. Read and simulate with the SDK; pay through the session.",
      text:`import {inspectAgreement} from "@nweta/policy-sdk/agreement";\nimport {preparePayment} from "@nweta/policy-sdk/intent";\nimport {connectSigner} from "@nweta/signer";\n\nconst account="${account}";\nconst state=await inspectAgreement(account);            // terms ${terms.slice(0,10)}…\nconst plan=await preparePayment({account,actor:"${agent}",amount:"0.03"}); // simulation only\nif(!plan.simulation.paidIfExecuted)throw Error("The agreement would refuse this payment");\nconst receipt=await connectSigner().pay({amount:"0.03",id:"invoice-0001"}); // session re-checks everything\nconsole.log(receipt.transaction,receipt.verify);`},
  };
}

export function AgentConnect(){
  const [agent,setAgent]=useState("");const [account,setAccount]=useState(OFFICIAL_ACCOUNTS[0]??"");
  const [bal,setBal]=useState<{okb:bigint;usdc:bigint;base:bigint;nonce:number}|null>(null);
  const [s,setS]=useState<S|null>(null);const [code,setCode]=useState<boolean|null>(null);
  const [err,setErr]=useState("");const [client,setClient]=useState<Client>("Claude Code");const [copied,setCopied]=useState("");
  const [payments,setPayments]=useState(3);const [tx,setTx]=useState("");
  useEffect(()=>{const p=new URLSearchParams(location.search);const a=p.get("agent");const c=p.get("account");if(a&&isAddr(a))setAgent(a);if(c&&isAddr(c))setAccount(c);},[]);

  async function check(){
    setErr("");setBal(null);setS(null);setCode(null);
    try{
      if(isAddr(agent)){
        const [o,u,head,n]=await Promise.all([rpc("eth_getBalance",[agent.trim(),"latest"]),
          rpc("eth_call",[{to:USDC,data:"0x70a08231"+agent.trim().slice(2).toLowerCase().padStart(64,"0")},"latest"]),
          rpc("eth_getBlockByNumber",["latest",false]),rpc("eth_getTransactionCount",[agent.trim(),"latest"])]);
        setBal({okb:BigInt(o),usdc:BigInt(u),base:BigInt(head.baseFeePerGas??0),nonce:Number(BigInt(n))});
      }
      if(isAddr(account)){
        const c=await rpc("eth_getCode",[account.trim(),"latest"]);setCode(c!=="0x");
        if(c!=="0x")setS(await inspectAgreement(account.trim(),{rpcUrl:MAINNET_RPC}));
      }
    }catch(e){setErr(e instanceof Error?e.message.split("\n")[0]:"Could not read X Layer")}
  }
  const plan=useMemo(()=>{if(!bal)return null;const fee=(bal.base>0n?bal.base:20_000_000n)*2n+1n;
    const gas=GAS.accept+GAS.payment*BigInt(payments);return {wei:gas*fee,gas};},[bal,payments]);
  const now=Math.floor(Date.now()/1000);
  const same=(a?:string,b?:string)=>!!a&&!!b&&a.toLowerCase()===b.toLowerCase();
  const ready:[string,boolean|null,string][]=[
    ["Agent signer address is valid",isAddr(agent)?true:agent?false:null,"Create it with the CLI or paste an existing address."],
    ["Agent has OKB for the planned gas",bal&&plan?bal.okb>=plan.wei:null,plan?`Needs about ${okb(plan.wei)} OKB at the current base fee (2× headroom).`:""],
    ["Agreement account is deployed",code,code===false?"No contract at this address yet (Stage 3 awaits approval).":""],
    ["This signer is the agreement's agent",s?same(s.agent,agent):null,s?`Agreement agent: ${s.agent}`:""],
    ["Agent accepted the exact terms",s?s.accepted:null,"Accept once, with the agent signer."],
    ["Authority not revoked or closed",s?!s.revoked&&!s.closed:null,""],
    ["Inside the validity window",s?now>=Number(s.config.starts)&&now<=Number(s.config.ends):null,s?`${new Date(Number(s.config.starts)*1000).toUTCString()} to ${new Date(Number(s.config.ends)*1000).toUTCString()}`:""],
    ["Agent financial brake released",s?s.agentBrake==="released":null,""],
    ["Allowance remaining",s?BigInt(s.config.allowance)>BigInt(s.agentSpent):null,s?`${usdc(BigInt(s.config.allowance)-BigInt(s.agentSpent))} of ${usdc(s.config.allowance)} USDC`:""],
  ];
  const cfg=configs(isAddr(account)?account:PROPOSED_ACCOUNT,isAddr(agent)?agent:"0xYourAgentAddress",s?.terms??"0x…");
  const c=cfg[client];
  const copy=(k:string,t:string)=>void navigator.clipboard.writeText(t).then(()=>{setCopied(k);setTimeout(()=>setCopied(""),2000);});
  const download=()=>{if(!c.file)return;const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([c.text],{type:"text/plain"}));a.download=c.file;a.click();URL.revokeObjectURL(a.href);};
  const start=`npx @nweta/signer@0.1.0 start --keystore <agent.json> --account ${isAddr(account)?account:PROPOSED_ACCOUNT} --terms ${s?.terms??"<0xTERMS from nweta inspect>"} --max-total 0.04 --max-payment 0.03 --max-gas-okb 0.0015 --duration 3600`;

  return <div className="connect">
    {!SIGNER_PUBLISHED&&<p role="note" className="notice"><strong>Not yet on npm:</strong> <code>@nweta/signer</code> (the restricted local signer used in steps 3 to 5) is built and passes its fork acceptance tests, but its publication awaits the owner&apos;s approval. Until then, run it from the repository&apos;s <code>packages/signer</code>. <code>@nweta/cli</code>, <code>@nweta/policy-sdk</code>, <code>@nweta/mcp</code> and <code>@nweta/tools</code> 0.1.0 are published.</p>}
    <section className="rule" aria-labelledby="c1"><h2 id="c1">1. A dedicated agent signer</h2>
      <p>Your agent signs with its own key, never yours. Nweta does not create keys in the browser or store them anywhere. The CLI writes an encrypted keystore on your machine and prints only the public address.</p>
      <pre tabIndex={0}><code>{`npx @nweta/cli@0.1.0 wallet create --out ./nweta-agent   # hidden passphrase prompt\nnpx @nweta/cli@0.1.0 wallet address ./nweta-agent/<file>.json`}</code></pre>
      <label htmlFor="agent">Agent signer address (new or existing)</label>
      <input id="agent" value={agent} onChange={e=>setAgent(e.target.value)} placeholder="0x…" autoComplete="off" spellCheck={false} className="mono"/>
      <label htmlFor="account">Agreement account</label>
      <input id="account" value={account} onChange={e=>setAccount(e.target.value)} placeholder="0x… (after Stage 3)" autoComplete="off" spellCheck={false} className="mono"/>
      {!OFFICIAL_ACCOUNTS.length&&<p className="muted"><small>No agreement is deployed yet. The proposed account is {PROPOSED_ACCOUNT}; it will exist only after the owner approves and verifies Stage 3.</small></p>}
      <label htmlFor="payments">Payments to plan gas for</label>
      <input id="payments" type="number" min={1} max={20} value={payments} onChange={e=>setPayments(Math.max(1,Math.min(20,Number(e.target.value)||1)))}/>
      <button type="button" onClick={()=>void check()}>Check on X Layer</button>
      {err&&<p role="alert" className="bad">{err}</p>}
      {bal&&<p role="status">OKB {okb(bal.okb)} · USDC {usdc(bal.usdc)} · transactions sent {bal.nonce}{plan&&<> · planned gas {plan.gas.toLocaleString()} units ≈ {okb(plan.wei)} OKB</>}</p>}
    </section>

    <section className="rule" aria-labelledby="c2"><h2 id="c2">2. Readiness</h2>
      <ul className="rows">{ready.map(([label,ok,detail])=><li key={label} className="row"><span><strong>{ok===null?"Not checked":ok?"Ready":"Not ready"}</strong> · {label}{detail&&<small>{detail}</small>}</span></li>)}</ul>
      {s&&<p><small>Task scope {s.taskScope.slice(0,18)}… · payout {s.agentRecipient} · cap {usdc(s.config.cap)} USDC · terms {s.terms.slice(0,18)}…</small></p>}
      {s&&!s.accepted&&<p><a href={`/agents/accept?account=${s.account}`}>Review and accept the exact terms →</a></p>}
    </section>

    <section className="rule" aria-labelledby="c3"><h2 id="c3">3. Unlock the signer for one session</h2>
      <p>In your own terminal, start a bounded session. You type the passphrase at a hidden prompt; it never goes into a chat, a config file or a command line. The session pays only the agreement&apos;s payout under its task, within the limits you set, and stops on Ctrl+C or expiry.</p>
      <pre tabIndex={0}><code>{start}</code></pre>
      <button type="button" className="secondary small" onClick={()=>copy("start",start)}>{copied==="start"?"Copied":"Copy command"}</button>
      <p><small>Check it any time with <code>npx @nweta/signer status</code>; end it with <code>npx @nweta/signer stop</code>.</small></p>
    </section>

    <section className="rule" aria-labelledby="c4"><h2 id="c4">4. Connect your agent</h2>
      <div role="tablist" aria-label="Agent environment" className="tabs">{CLIENTS.map(k=><button key={k} role="tab" type="button" aria-selected={client===k} className={client===k?"":"secondary"} onClick={()=>setClient(k)}>{k}</button>)}</div>
      <div role="tabpanel" aria-label={client}>
        <p>{c.note}</p>
        <pre tabIndex={0}><code>{c.text}</code></pre>
        <button type="button" className="secondary small" onClick={()=>copy(client,c.text)}>{copied===client?"Copied":"Copy"}</button>
        {c.file&&<button type="button" className="secondary small" onClick={download}>Download {c.file}</button>}
        <p><small>These files contain only package names, public addresses and the hosted MCP URL. No private key, passphrase or buyer token belongs in them.</small></p>
      </div>
    </section>

    <section className="rule" aria-labelledby="c5"><h2 id="c5">5. Ask, pay, verify</h2>
      <p>Ask your agent, for example: <q>Check my Nweta signer status, then pay 0.03 USDC for today&apos;s report.</q> It calls <code>pay_agreement_recipient</code>; the session re-reads the agreement, simulates, signs and returns the receipt. An instruction outside the agreement is refused before anything is signed.</p>
      <label htmlFor="tx">Payment transaction hash</label>
      <input id="tx" value={tx} onChange={e=>setTx(e.target.value)} placeholder="0x…" className="mono" autoComplete="off" spellCheck={false}/>
      {/^0x[0-9a-fA-F]{64}$/.test(tx)&&<pre tabIndex={0}><code>{`npx @nweta/cli@0.1.0 verify ${tx} ${isAddr(account)?account:"<account>"}`}</code></pre>}
      <p><a href="/proof">Open Nweta Proof</a> to see indexed decisions for official accounts.</p>
      <p><small>x402: start the session with <code>--x402-resource {X402}</code> and a protected buyer-token file; the agent then calls <code>buy_x402_resource</code>. After an interruption, <code>resume_x402_purchase</code> with the same key redeems the existing payment and never pays again.</small></p>
    </section>
  </div>;
}
