import Link from "next/link";
import {SiteHeader} from "./site/SiteHeader";
import {SiteFooter} from "./site/SiteFooter";
import {ScenarioPlayer} from "./ScenarioPlayer";
import {RootDiagram} from "./RootDiagram";
import {HeroArt,Spot,EcosystemArt} from "./site/Art";
import {explorerTx} from "../lib/mainnet-evidence";
import {agreementAccount,explorerAddress,figures,packages,receipts,repoTree,shortHash,tapekitUrl} from "../lib/demonstration";

const tx=(i:number)=>receipts[i][3];

export function Landing(){
  return <>
    <SiteHeader/>
    <main id="main" className="landing">
      <section className="hero" aria-labelledby="hero-h">
        <div className="hero-copy">
          <p className="eyebrow"><span className="dot" aria-hidden/>Live on X Layer</p>
          <h1 id="hero-h">Set the terms once. <em>Every payment</em> keeps them.</h1>
          <p className="lede">Give an AI agent a task, a recipient, an allowance and an expiry. It accepts the terms before it can spend. TapeOut circuits on X Layer evaluate each payment against those terms, while people keep control of their own financial decisions.</p>
          <div className="cta"><Link className="button" href="/agreements">Create an agreement</Link><Link className="button secondary" href="/demo">Try to break an agreement</Link></div>
          <p className="fine">The playground is read-only: it asks the live circuit and moves no money. Agreements you create are real, funded and signed by you.</p>
        </div>
        <HeroArt/>
      </section>

      <section className="band" aria-labelledby="ev-h">
        <div className="section-head"><p className="eyebrow">Historical mainnet demonstration, December 2026</p><h2 id="ev-h">Real decisions. Verifiable outcomes.</h2>
          <p className="lede">One fixed-term agreement ran on X Layer mainnet with real USDC. These are demonstration figures, not customer adoption.</p></div>
        <ul className="figures">{figures.map(([n,l])=><li key={l}><span className="figure-n">{n}</span><span>{l}</span></li>)}</ul>
        <div className="cta"><Link className="button secondary" href="/judge">Follow the full demonstration</Link><Link className="quiet" href="/proof">Open the Proof explorer</Link></div>
      </section>

      <section className="band" aria-labelledby="prob-h">
        <div className="section-head"><h2 id="prob-h">Permission to spend is not permission to do everything.</h2>
          <p className="lede">Handing over a card or a key gives all of it at once. Real delegation is narrower, and the cases that matter are the ones at the edge.</p></div>
        <ul className="cards cards-5">
          <li className="card"><Spot kind="task"/><h3>The wrong supplier</h3><p>An agent is authorised to pay one supplier, then receives a request to pay another.</p></li>
          <li className="card"><Spot kind="reserve"/><h3>Past the allowance</h3><p>A delegated purchase would take spending beyond what was agreed.</p></li>
          <li className="card"><Spot kind="approve"/><h3>Needs a second person</h3><p>A legitimate payment is large enough that someone should approve it first.</p></li>
          <li className="card"><Spot kind="brake"/><h3>The task has ended</h3><p>The work is over, but the agent still tries to spend.</p></li>
          <li className="card"><Spot kind="voice"/><h3>Help without handing over</h3><p>A person wants assistance making payments without giving away unrestricted authority.</p></li>
        </ul>
      </section>

      <section className="band split" aria-labelledby="agr-h">
        <div><h2 id="agr-h">Give authority, not unrestricted access.</h2>
          <p>The demonstration agreement on mainnet set these terms. The agent, Claude Code, accepted the exact terms hash with its own signer before it could spend.</p>
          <p className="fine">Historical and revoked: this agreement is not an active spending facility.</p>
          <a className="quiet" href={explorerAddress(agreementAccount)} target="_blank" rel="noreferrer">Agreement account {shortHash(agreementAccount)}</a></div>
        <article className="doc" aria-label="Demonstration agreement terms">
          <header className="doc-head"><span>Agreement · X Layer 196</span><span className="chip chip-muted">Revoked, not closed</span></header>
          <h3 className="doc-title">Owner, agent and approver</h3>
          <dl className="terms">
            <div><dt>Daily budget</dt><dd className="num">1.00 USDC</dd></div>
            <div><dt>Single-payment cap</dt><dd className="num">0.20 USDC</dd></div>
            <div><dt>Protected reserve</dt><dd className="num">0.10 USDC</dd></div>
            <div><dt>Human approval</dt><dd>above 0.10 USDC</dd></div>
          </dl>
          <p className="doc-sub">Agent only</p>
          <dl className="terms">
            <div><dt>Cumulative allowance</dt><dd className="num">0.30 USDC</dd></div>
            <div><dt>Recipient</dt><dd>one fixed address</dd></div>
            <div><dt>Task</dt><dd>fixed by its hash</dd></div>
            <div><dt>Valid</dt><dd>6–20 Dec 2026</dd></div>
          </dl>
          <footer className="doc-foot"><Spot kind="accept"/><span>Accepted by the agent’s own signer · <a href={explorerTx(tx(1))} target="_blank" rel="noreferrer">{shortHash(tx(1))}</a></span></footer>
        </article>
      </section>

      <section className="band" aria-labelledby="try-h">
        <div className="split"><div><h2 id="try-h">Try to break the agreement.</h2>
          <p>Pick a situation. Nweta sends its facts to circuit 43 on X Layer mainnet and shows the decision, the terms that decided it and the brake state afterwards.</p>
          <p className="fine">A read-only evaluation. Nothing is paid or settled.</p>
          <Link className="quiet" href="/demo">All eight situations</Link></div>
          <ScenarioPlayer compact/></div>
      </section>

      <section className="band split reverse" aria-labelledby="pay-h">
        <div className="voice-demo" aria-label="Example instructions">
          <p className="voice-line"><Spot kind="voice"/>“Pay Amara five thousand Nigerian naira.”</p>
          <p className="voice-line">“Pay twenty dollars to Chidi.”</p>
          <p className="voice-line is-ask">“Pay 5000 to Jewel.”<span className="chip">Which currency?</span></p>
        </div>
        <div><h2 id="pay-h">Your money. Your instructions. Your confirmation.</h2>
          <p>Speak or type a payment. Nweta shows what it understood, asks when the currency is unclear, and waits for you to review the recipient and amount.</p>
          <ul className="ticks"><li>Currency shown is indicative; settlement is in USDC on X Layer</li><li>Voice is an input method. It never authorises or starts a payment</li><li>Live payments are made from your own agreement, which you review and sign; the quick-pay workspace is a practice preview</li></ul>
          <Link className="quiet" href="/pay">How Nweta Pay works</Link></div>
      </section>

      <section className="band split" aria-labelledby="agent-h">
        <div><h2 id="agent-h">An agent’s authority should end where its agreement ends.</h2>
          <ul className="ticks"><li>Explicit acceptance of the terms, with a dedicated agent signer</li><li>Fixed recipient, task and allowance, with an expiry</li><li>Approval above a threshold, and revocation</li><li>Every decision independently verifiable</li></ul>
          <Link className="quiet" href="/agents">How agent agreements work</Link></div>
        <figure className="terminal">
          <pre tabIndex={0} aria-label="Excerpts from the committed Claude Code transcripts"><code>{`step2-accept.jsonl
Agreement accepted successfully.
- Result: accepted = true
- Transaction hash: ${shortHash(tx(1))}

step4-pay.jsonl
Payment approved and executed.
- Decision: Paid
- Amount: 0.03 USDC
- Transaction hash: ${shortHash(tx(3))}

step5-x402-resume.jsonl
Resume succeeded on the first call.
- Redemption result: Successful, recovered: true
- Payment transaction: ${shortHash(tx(4))}`}</code></pre>
          <figcaption>Excerpts of the agent’s final replies, quoted from the <a href={`${repoTree}/docs/proposal-b-agent`}>unedited Claude Code transcripts</a>. Hashes shortened. The x402 redemption was recovered after a finality delay without paying again.</figcaption></figure>
      </section>

      <section className="band" aria-labelledby="dev-h">
        <div className="section-head"><h2 id="dev-h">Build financial authority into your application.</h2>
          <p className="lede">Inspect an agreement, prepare an intent, validate it, sign inside a restricted session and verify the receipt. Read-only tools never hold keys; only the local signer signs.</p></div>
        <ul className="cards cards-5">{packages.map(p=><li key={p} className="card card-pkg"><a href={`https://www.npmjs.com/package/@nweta/${p}`}><code>@nweta/{p}</code></a><p>{({"policy-sdk":"Library: amounts, intents and decision verification","cli":"The nweta command, including verify","mcp":"Local read-only MCP server","tools":"OpenAI Agents SDK and LangGraph tools","signer":"Restricted local signing session"} as Record<string,string>)[p]}</p></li>)}</ul>
        <pre tabIndex={0} className="cmd"><code>{`npx @nweta/cli verify ${tx(3)} ${agreementAccount}`}</code></pre>
        <RootDiagram/>
        <div className="cta"><Link className="button" href="/developers">Developer guide</Link><Link className="quiet" href="/studio">Studio</Link><Link className="quiet" href="/library">Library</Link></div>
      </section>

      <section className="band" aria-labelledby="use-h">
        <div className="section-head"><h2 id="use-h">Where bounded authority matters.</h2>
          <p className="lede">Use cases Nweta’s existing features address. Commercial models such as infrastructure fees are future opportunities; there is no billing, revenue or external customer today.</p></div>
        <ul className="cards cards-3">
          <li className="card"><h3>Procurement agents</h3><p>Supplier-specific authority: one recipient, one task, one allowance.</p></li>
          <li className="card"><h3>Fixed-term purchasing</h3><p>Delegation that ends on a date without anyone remembering to switch it off.</p></li>
          <li className="card"><h3>Assisted payments</h3><p>A designated person approves larger payments but can never spend.</p></li>
          <li className="card"><h3>Agents buying resources</h3><p>x402 purchases from an agreement account, with recovery that never pays twice.</p></li>
          <li className="card"><h3>Verifiable decisions</h3><p>Applications that need anyone to replay why a payment was allowed or refused.</p></li>
          <li className="card"><h3>Reusable policy</h3><p>Developers composing registered circuits instead of rewriting limits.</p></li>
        </ul>
      </section>

      <section className="band split" aria-labelledby="eco-h">
        <div><h2 id="eco-h">What each part does.</h2>
          <dl className="glossary">
            <div><dt>TapeOut</dt><dd>Computes the financial policy</dd></div><div><dt>X Layer</dt><dd>Holds financial state and settles USDC</dd></div>
            <div><dt>NAND</dt><dd>Exact policy logic</dd></div><div><dt>LATCH</dt><dd>Persistent brake state</dd></div>
            <div><dt>REF</dt><dd>Reusable hierarchical computation</dd></div><div><dt>DeWEB</dt><dd>Publishes the policy laboratory on chain</dd></div>
            <div><dt>TapeKit</dt><dd>Serves that artifact <a href={tapekitUrl}>in the browser</a></dd></div><div><dt>TapeSend</dt><dd>Seven authenticated historical notices</dd></div>
            <div><dt>x402</dt><dd>Agent resource purchase and recovery</dd></div>
          </dl></div>
        <EcosystemArt/>
      </section>

      <div className="dark-band"><section className="band" aria-labelledby="close-h">
        <h2 id="close-h">Set the terms. Keep the control.</h2>
        <ul className="closing">
          <li><Link href="/agreements">Create an agreement</Link></li><li><Link href="/demo">Try to break an agreement</Link></li><li><Link href="/app">Explore the payment experience</Link></li>
          <li><Link href="/agents/connect">Connect an agent</Link></li><li><Link href="/developers">Build with Nweta</Link></li><li><Link href="/judge">Verify the mainnet evidence</Link></li>
        </ul>
        <p className="muted">Six circuits are registered on X Layer mainnet. The demonstration agreement settled 0.22 USDC; its agent authority is revoked and it is not closed. New agreements, funding and signed payments are live; the hosted x402 seller is paused because its agreement’s agent is revoked. No independent security audit.</p>
      </section></div>
    </main>
    <SiteFooter/>
  </>;
}
