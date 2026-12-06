import Link from "next/link";
import {Shell,PageIntro} from "../../components/site/Shell";
import {Status} from "../../components/site/Status";

export const metadata={title:"Pay",description:"Accessible payments with limits you set and a trusted person who can approve."};

export default function PayPage(){
  return <Shell width="reading">
    <PageIntro kicker="Nweta Pay" title="Payments that keep your rules." lede="Send and receive USDC on X Layer by voice or touch, see amounts in the currency you think in, and decide in advance how money may leave your account.">
      <div className="cta"><Link className="button" href="/app">Open Nweta</Link><Link className="button secondary" href="/app/voice">Try saying a payment</Link></div>
    </PageIntro>
    <h2>How a payment works</h2>
    <ol className="clauses">
      <li><span><strong>Say or type it</strong>“Pay 5000 naira to Amara.” Nweta fills in the form, and you can correct anything it misheard.</span></li>
      <li><span><strong>Review the exact payment</strong>Recipient, amount, the USDC it settles as, and the network, read aloud if you want.</span></li>
      <li><span><strong>Your rules decide</strong>Per-payment and daily limits, the brake, and a trusted person’s approval above your threshold.</span></li>
      <li><span><strong>You confirm, and get a receipt</strong>You sign it yourself, and the receipt links to the X Layer explorer.</span></li>
    </ol>
    <h2>What works today</h2>
    <table className="evidence-table"><caption>Nweta Pay capabilities in this pre-release</caption><thead><tr><th scope="col">Feature</th><th scope="col">Status</th></tr></thead><tbody>
      <tr><td>Practice payments, limits, contacts, voice and spoken review</td><td><Status kind="simulation">Works with sample money</Status></td></tr>
      <tr><td>Saving your contacts and preferences to an account</td><td><Status kind="sign-in"/></td></tr>
      <tr><td>Rules evaluated by live circuits</td><td><Status kind="live"/></td></tr>
      <tr><td>Real USDC payments and receipts</td><td><Status kind="not-deployed"/></td></tr>
    </tbody></table>
    <p className="muted">Nweta shows indicative values in NGN, GHS, GBP, EUR and USD. Payments settle in USDC; there are no bank deposits, withdrawals or cash payouts.</p>
  </Shell>;
}
