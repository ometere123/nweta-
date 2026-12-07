import Link from "next/link";
import {Shell,PageIntro} from "../../components/site/Shell";
import {Status} from "../../components/site/Status";

export const metadata={title:"Agents",description:"Give an AI agent scoped spending authority: a task, an allowance, a payee and an end date."};

export default function AgentsPage(){
  return <Shell>
    <PageIntro kicker="Nweta Agents" title="Delegate the task. Define the authority." lede="An agent accepts exact terms with its own signer before it can spend: one recipient, one task, an allowance and an expiry. Every payment it requests is evaluated on X Layer, outside the agent’s reach.">
      <div className="cta"><Link className="button" href="/agents/connect">Connect your agent</Link><Link className="button secondary" href="/agreements">Create an agreement</Link><Link className="button secondary" href="/agents/accept">Accept an agreement as an agent</Link><Link href="/demo">Watch an agent get refused</Link></div>
    </PageIntro>
    <ol className="steps" aria-label="How agent spending works"><li>Define terms</li><li>Agent accepts</li><li>Request payment</li><li>Evaluate</li><li>Settle or refuse</li><li>Verify</li></ol>
    <section className="split" aria-labelledby="mandate-h">
      <div><h2 id="mandate-h">What a mandate says</h2><p>Every agent agreement answers the questions you would ask before handing someone your card.</p></div>
      <table className="evidence-table"><caption>An illustrative mandate, with how each term is enforced</caption>
        <thead><tr><th scope="col">Term</th><th scope="col">Example</th><th scope="col">Enforced by</th></tr></thead>
        <tbody>
          <tr><td>Task scope</td><td>Pay the agreed research vendor for summaries</td><td>Task fingerprint fixed in the account</td></tr>
          <tr><td>Payee</td><td>One named address</td><td>Agreement account</td></tr>
          <tr><td>Allowance</td><td>2 USDC in total</td><td>Circuit 43 (exact 32-bit sum)</td></tr>
          <tr><td>Most per payment</td><td>1 USDC</td><td>Agreement account</td></tr>
          <tr><td>Human approval</td><td>Above 0.25 USDC, the approver signs</td><td>Agreement account</td></tr>
          <tr><td>Dates</td><td>Seven days from today</td><td>Circuit 43 (two comparators)</td></tr>
          <tr><td>Repeats</td><td>Same invoice paid once</td><td>Circuit 43 (duplicate guard)</td></tr>
          <tr><td>Brake</td><td>Certain violations latch this actor’s brake until the owner resets it</td><td>Circuit 43 (LATCH)</td></tr>
        </tbody></table>
    </section>
    <section className="band" style={{paddingInline:0}} aria-labelledby="status-h">
      <h2 id="status-h">Delegation, step by step</h2>
      <ol className="clauses">
        <li><span><strong>Draft</strong>You write the mandate in your workspace and save it. <Status kind="sign-in">Available now</Status></span></li>
        <li><span><strong>Test</strong>Check a sample payment against the live circuit on mainnet. <Status kind="live"/></span></li>
        <li><span><strong>Deploy and accept</strong>You deploy your agreement from your own wallet, and the agent accepts the exact terms hash with its own signer. <Status kind="live"/></span></li>
        <li><span><strong>Fund</strong>You move only the USDC the agreement covers into the account. <Status kind="live"/></span></li>
        <li><span><strong>Act and revoke</strong>The agent pays within the terms, and its authority can be revoked or simply expires. <Status kind="live"/></span></li>
      </ol>
    </section>
    <section className="band" style={{paddingInline:0}} aria-labelledby="builders-h">
      <h2 id="builders-h">For agent builders</h2>
      <p>Agents connect through the Nweta MCP server or the SDK. The read-only MCP server lets them read terms and check an intent. Only the restricted local signer, <code>@nweta/signer</code>, signs, inside a limited session with the agent’s own key. Agents never hold the owner’s keys, and Nweta’s AI never signs.</p>
      <Link className="quiet" href="/developers#mcp">MCP and SDK setup</Link>
    </section>
  </Shell>;
}
