import Image from "next/image";
import Link from "next/link";
import {SiteHeader} from "./site/SiteHeader";
import {SiteFooter} from "./site/SiteFooter";
import {Status} from "./site/Status";
import {ScenarioPlayer} from "./ScenarioPlayer";
import {RootDiagram} from "./RootDiagram";
import {mainnetCircuits,explorerTx} from "../lib/mainnet-evidence";

const market="https://images.unsplash.com/photo-1790523963876-f74d940872cf?auto=format&fit=crop&w=1200&q=70";
const elder="https://images.unsplash.com/photo-1758691031979-6128d4029604?auto=format&fit=crop&w=1200&q=70";

export function Landing(){
  return <>
    <SiteHeader/>
    <main id="main">
      <section className="hero" aria-labelledby="hero-h">
        <div>
          <p className="kicker">Nweta · Money on your terms</p>
          <h1 id="hero-h">Set the terms once. <em>Every payment</em> keeps them.</h1>
          <p className="lede">Nweta turns spending rules into agreements that people, families and AI agents can rely on: who can be paid, how much, until when, and what stops everything. X Layer checks the terms before any money moves.</p>
          <div className="cta"><Link className="button" href="/demo">Try it, no wallet needed</Link><Link className="button secondary" href="/app">Open Nweta</Link></div>
          <nav aria-label="Start as" className="entry-points"><Link href="/pay">I pay for myself or my family →</Link><Link href="/agents">I run an AI agent →</Link><Link href="/developers">I build payment products →</Link></nav>
          <p className="muted">Six policy circuits and one agreement account are live on X Layer mainnet. A controlled real-payment demonstration is complete; settlement is now switched off, so the app runs in practice mode.</p>
        </div>
        <figure className="photo">
          <Image src={market} alt="A man sits on a low wooden stool among market stalls, looking at his phone." width={900} height={1200} priority sizes="(max-width: 900px) 100vw, 560px" style={{aspectRatio:"3/4"}}/>
          <figcaption>Everyday trade, in the middle of a working day. Photograph: <a href="https://unsplash.com/photos/man-using-smartphone-in-market-XpxDG_bPys8">Josh Marty, Unsplash</a></figcaption>
        </figure>
      </section>

      <section className="band" aria-labelledby="who-h">
        <h2 id="who-h">One set of terms, three kinds of user.</h2>
        <p className="lede">The same agreement language works whether a person is paying, an agent is paying for someone, or a developer is building the payment.</p>
        <div className="audiences">
          <section aria-labelledby="a-people"><h3 id="a-people">People</h3><p>Pay by voice or touch, in a currency you think in, with limits you set and a trusted person who can approve larger payments. You confirm every payment, and AI never signs for you.</p><Link className="quiet" href="/pay">Nweta Pay</Link></section>
          <section aria-labelledby="a-agents"><h3 id="a-agents">Agents</h3><p>Give an AI agent a written task, an allowance, a payee and an end date. It can act quickly within those terms and can’t act outside them, whatever it is told.</p><Link className="quiet" href="/agents">Nweta Agents</Link></section>
          <section aria-labelledby="a-devs"><h3 id="a-devs">Developers</h3><p>Evaluate the live circuits over a public API, compose new policies from 28 designs, and wire agreements into your product with the SDK, CLI and MCP server.</p><Link className="quiet" href="/developers">Nweta Developers</Link></section>
        </div>
      </section>

      <section className="band split" aria-labelledby="how-h">
        <div><h2 id="how-h">An agreement reads like a document, and holds like a lock.</h2><p>Each clause becomes an exact rule. When a payment is requested, every rule is evaluated together on X Layer, and a single “no” stops the payment.</p><Link className="quiet" href="/agreements">Prepare an agreement</Link></div>
        <ol className="clauses">
          <li><span><strong>Who may act</strong>An agent, a family member, or you. Each is named, and anyone not named can’t act.</span></li>
          <li><span><strong>What the money is for</strong>The task in plain words, fixed by its fingerprint so it can’t change quietly.</span></li>
          <li><span><strong>How much</strong>A budget, a most-per-payment and an allowance, counted to the millionth of a USDC.</span></li>
          <li><span><strong>Until when</strong>A start and an end date. Authority simply stops.</span></li>
          <li><span><strong>What stops everything</strong>One violation latches a financial brake that only the owner can release.</span></li>
        </ol>
      </section>

      <section className="band" aria-labelledby="try-h">
        <div className="split"><div><h2 id="try-h">See a rule decide, live.</h2><p>Pick a situation. Nweta asks the agreement circuit registered on X Layer mainnet and shows you, in plain words, what passed and what didn’t. It’s read-only: nothing is paid.</p><Link className="quiet" href="/demo">All eight situations</Link></div><ScenarioPlayer compact/></div>
      </section>

      <section className="band split" aria-labelledby="agent-h">
        <div><p className="kicker">For autonomous agents</p><h2 id="agent-h">An agent that asks before it pays.</h2>
          <p>Agents connect without a login screen, through MCP or the SDK, with their own signer. Before signing, the agent checks its intent against the agreement it accepted. Out-of-terms requests never reach the signer, and if one is sent anyway, the account refuses it and latches the brake.</p>
          <Link className="quiet" href="/agents">How agent agreements work</Link></div>
        <figure className="terminal"><pre tabIndex={0} aria-label="Output of examples/agent-guarded-payment.mjs against the hosted MCP server"><code>{`$ node examples/agent-guarded-payment.mjs
Policy root on mainnet: circuit 43 (Agreement root)

Pay the agreed recipient 0.03 USDC
  -> paid
  Hand this intent to the agent's own signer.

Pay 0.21 USDC (above the 0.20 cap)
  -> refused: above the single-payment cap
  Do not sign. The account would refuse and latch the brake.

Pay a different recipient 0.03 USDC
  -> refused: outside the agent's recipient, task or allowance`}</code></pre>
          <figcaption>Real output from the hosted, read-only MCP server. These are policy predictions: no agreement account is deployed yet.</figcaption></figure>
      </section>

      <section className="band" aria-labelledby="dev-h">
        <p className="kicker">For developers</p><h2 id="dev-h">Twenty-eight designs. One registered root you can call today.</h2>
        <p className="lede">Every rule is a TapeOut circuit of NAND gates and LATCH memory. The agreement root reuses its parts by reference, so the whole agreement costs 312 gates on mainnet.</p>
        <RootDiagram/>
        <div className="cta"><Link className="button" href="/library">Browse the Library</Link><Link href="/studio">Write a policy in Studio</Link><Link href="/developers#mcp">Connect over MCP</Link></div>
      </section>

      <div className="dark-band"><section className="band" aria-labelledby="ev-h">
        <h2 id="ev-h">What is real today.</h2>
        <p className="muted">We separate what runs on mainnet from what is simulated or still to come. Each row links to its evidence.</p>
        <div className="table-wrap"><table className="evidence-table"><caption>Nweta policy circuits on X Layer mainnet (TapeOut processor 0x57F3…A355)</caption>
          <thead><tr><th scope="col">Circuit</th><th scope="col">What it decides</th><th scope="col">Status</th></tr></thead>
          <tbody>{mainnetCircuits.map(c=><tr key={c.id}><td className="num">{c.id}</td><td>{c.name}. <span className="muted">{c.role}</span></td><td><a href={explorerTx(c.hash)} target="_blank" rel="noreferrer">Registered, block {c.block.toLocaleString("en-US")}</a></td></tr>)}
            <tr><td>—</td><td>Agreement account that holds USDC and enforces these decisions</td><td className="accent">Deployed on mainnet; demonstration complete, revoked, not closed</td></tr>
          </tbody></table></div>
        <div className="cta"><Link className="button" href="/proof">See the proof</Link><Link href="/circuits">Evaluate each circuit yourself</Link></div>
      </section></div>

      <section className="band split reverse" aria-labelledby="access-h">
        <figure className="photo">
          <Image src={elder} alt="An older woman sitting on a sofa at home smiles as she reads her phone." width={1200} height={900} sizes="(max-width: 900px) 100vw, 680px" style={{aspectRatio:"4/3"}}/>
          <figcaption>At home, at her own pace. Photograph: <a href="https://unsplash.com/photos/elderly-woman-smiling-while-looking-at-smartphone-cHbyGVOQspk">Vitaly Gariev, Unsplash</a></figcaption>
        </figure>
        <div><h2 id="access-h">Built for people who don’t want to learn crypto.</h2>
          <ul className="ticks"><li>Say “Pay 5000 naira to Amara” and check what Nweta understood before anything happens</li><li>Hear every payment read back to you</li><li>Large text, full keyboard use and screen reader labels</li><li>No seed phrases, no jargon on payment screens</li><li>A trusted person can approve, but can never spend your money</li></ul>
          <Link className="quiet" href="/accessibility">Accessibility in detail</Link></div>
      </section>

      <section className="band" aria-labelledby="start-h">
        <h2 id="start-h">Getting started.</h2>
        <ol className="clauses">
          <li><span><strong>Try a situation</strong>No account, no wallet. <Link href="/demo">Open the scenarios</Link>.</span></li>
          <li><span><strong>Open Nweta</strong>Practise a payment, set your limits, and draft an agreement for an agent. <Link href="/app">Open Nweta</Link>.</span></li>
          <li><span><strong>Build on it</strong>Call the live circuits from your code. <Link href="/developers">Read the developer guide</Link>.</span></li>
        </ol>
        <p className="muted"><Status kind="live"/> One demonstration agreement settled real USDC on X Layer, with every decision replayable on the Proof page. Its agent authority is revoked (the agreement itself stays open until the owner closes it after expiry), and payments on this site are switched off.</p>
      </section>
    </main>
    <SiteFooter/>
  </>;
}
