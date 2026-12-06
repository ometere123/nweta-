import Link from "next/link";
import {Shell,PageIntro} from "../../components/site/Shell";
import {Status} from "../../components/site/Status";

export const metadata={title:"Agents",description:"Give an AI agent scoped spending authority: a task, an allowance, a payee and an end date."};

export default function AgentsPage(){
  return <Shell>
    <PageIntro kicker="Nweta Agents" title="An agent can spend for you. Only on your terms." lede="Agents are fast and tireless, and they can be talked into things. Nweta gives an agent a written mandate it cannot exceed. The limit is enforced on X Layer, outside the agent’s reach.">
      <div className="cta"><Link className="button" href="/agents/connect">Connect your agent</Link><Link className="button secondary" href="/app/agreements">Write an agent mandate</Link><Link className="button secondary" href="/agents/accept">Accept an agreement as an agent</Link><Link href="/demo">Watch an agent get refused</Link></div>
    </PageIntro>
    <section className="split" aria-labelledby="mandate-h">
      <div><h2 id="mandate-h">What a mandate says</h2><p>Every agent agreement answers the questions you would ask before handing someone your card.</p></div>
      <table className="evidence-table"><caption>An example mandate, with how each term is enforced</caption>
        <thead><tr><th scope="col">Term</th><th scope="col">Example</th><th scope="col">Enforced by</th></tr></thead>
        <tbody>
          <tr><td>Task scope</td><td>Pay the agreed research vendor for summaries</td><td>Task fingerprint fixed in the account</td></tr>
          <tr><td>Payee</td><td>One named address</td><td>Agreement account</td></tr>
          <tr><td>Allowance</td><td>2 USDC in total</td><td>Circuit 43 (exact 32-bit sum)</td></tr>
          <tr><td>Most per payment</td><td>1 USDC</td><td>Agreement account</td></tr>
          <tr><td>Human approval</td><td>Above 0.25 USDC, the approver signs</td><td>Agreement account</td></tr>
          <tr><td>Dates</td><td>Seven days from today</td><td>Circuit 43 (two comparators)</td></tr>
          <tr><td>Repeats</td><td>Same invoice paid once</td><td>Circuit 43 (duplicate guard)</td></tr>
          <tr><td>Emergency stop</td><td>One violation stops everything</td><td>Circuit 43 (LATCH brake)</td></tr>
        </tbody></table>
    </section>
    <section className="band" style={{paddingInline:0}} aria-labelledby="status-h">
      <h2 id="status-h">Delegation, step by step</h2>
      <ol className="clauses">
        <li><span><strong>Draft</strong>You write the mandate in your workspace and save it. <Status kind="sign-in">Available now</Status></span></li>
        <li><span><strong>Test</strong>Check a sample payment against the live circuit on mainnet. <Status kind="live"/></span></li>
        <li><span><strong>Deploy and accept</strong>The account is deployed and each party accepts the exact terms. <Status kind="not-deployed"/></span></li>
        <li><span><strong>Fund</strong>You move only the USDC the agent may spend into the account. <Status kind="not-deployed"/></span></li>
        <li><span><strong>Act and revoke</strong>The agent pays within the terms. You can revoke at any time, and authority ends on the end date. <Status kind="fork"/></span></li>
      </ol>
    </section>
    <section className="band" style={{paddingInline:0}} aria-labelledby="builders-h">
      <h2 id="builders-h">For agent builders</h2>
      <p>Agents connect through the Nweta MCP server or the SDK. They can read their terms and simulate a payment, and once accounts are deployed they can submit an intent. They never hold the owner’s keys, and Nweta’s AI never signs.</p>
      <Link className="quiet" href="/developers#mcp">MCP and SDK setup</Link>
    </section>
  </Shell>;
}
