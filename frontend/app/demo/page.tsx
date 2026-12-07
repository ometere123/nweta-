import Link from "next/link";
import {Shell,PageIntro} from "../../components/site/Shell";
import {ScenarioPlayer} from "../../components/ScenarioPlayer";

export const metadata={title:"Try a scenario",description:"See Nweta’s live agreement circuit decide eight real situations on X Layer mainnet, without a wallet."};

export default function DemoPage(){
  return <Shell>
    <PageIntro kicker="Read-only · no wallet, no payment" title="Try to break the agreement." lede="Eight everyday situations: a person paying, an agent within its allowance, an agent going too far, a repeat invoice, a brake being pulled, and more. Each one is decided by the agreement circuit registered on X Layer mainnet."/>
    <ScenarioPlayer/>
    <section className="band" style={{padding:"48px 0 0"}} aria-labelledby="next-h">
      <h2 id="next-h" className="h3">What happens around this decision</h2>
      <p>In the deployed demonstration agreement, the account sent exactly these facts to the circuit in the same transaction as the payment, recomputed the relevant results independently, and recorded both so that anyone can replay them. The per-payment cap, reserve and approver signature are enforced by the account itself.</p>
      <div className="cta"><Link className="button" href="/app/agreements">Draft your own agreement</Link><Link href="/proof">How to verify a decision</Link><Link href="/circuits">Evaluate each circuit</Link></div>
    </section>
  </Shell>;
}
