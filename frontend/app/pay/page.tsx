import Link from "next/link";
import {Shell,PageIntro} from "../../components/site/Shell";
import {Status} from "../../components/site/Status";

export const metadata={title:"Pay",description:"Accessible payments with limits you set and a trusted person who can approve."};

export default function PayPage(){
  return <Shell width="reading">
    <PageIntro kicker="Nweta Pay" title="Pay in your own words." lede="Say or type a payment, see it in the currency you think in, and review the exact recipient and amount before anything happens. Live payments are made from an agreement you create, fund and sign; the quick-pay workspace below is a practice preview.">
      <div className="cta"><Link className="button" href="/agreements">Create an agreement</Link><Link className="button secondary" href="/app">Open the workspace</Link><Link className="button secondary" href="/app/voice">Try saying a payment</Link></div>
    </PageIntro>
    <h2>How a payment works</h2>
    <ol className="clauses">
      <li><span><strong>Say or type it</strong>“Pay Amara five thousand Nigerian naira.” Nweta fills in the form, and you can correct anything it misheard. If you say “Pay 5000 to Jewel”, it asks which currency you mean.</span></li>
      <li><span><strong>Review the exact payment</strong>Recipient, amount, the USDC it settles as, and the network, read aloud if you want.</span></li>
      <li><span><strong>Your rules decide</strong>Per-payment and daily limits, the brake, and a trusted person’s approval above your threshold.</span></li>
      <li><span><strong>You confirm</strong>Voice never authorises a payment. Only your own signature does. In the practice workspace no USDC moves.</span></li>
    </ol>
    <h2>What works today</h2>
    <table className="evidence-table"><caption>Nweta Pay today</caption><thead><tr><th scope="col">Feature</th><th scope="col">Status</th></tr></thead><tbody>
      <tr><td>Practice payments, limits, contacts, voice and spoken review</td><td><Status kind="simulation">Works with sample money</Status></td></tr>
      <tr><td>Saving your contacts and preferences to an account</td><td><Status kind="sign-in"/></td></tr>
      <tr><td>Rules evaluated by live circuits</td><td><Status kind="live"/></td></tr>
      <tr><td>Signed USDC payments from your own agreement</td><td><Status kind="live">Live on X Layer</Status></td></tr>
      <tr><td>Quick-pay workspace payments</td><td><Status kind="simulation">Practice preview</Status></td></tr>
      <tr><td>Voice transcription and interpretation</td><td><Status kind="live">Accepted on a production iPhone</Status></td></tr>
    </tbody></table>
    <p className="muted">Nweta shows indicative values in NGN, GHS, GBP, EUR and USD. Payments settle in USDC; there are no bank deposits, withdrawals or cash payouts.</p>
  </Shell>;
}
