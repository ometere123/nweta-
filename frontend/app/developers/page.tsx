import Link from "next/link";
import {Shell,PageIntro} from "../../components/site/Shell";
import {Status} from "../../components/site/Status";

export const metadata={title:"Developers",description:"Nweta public API, SDK, CLI and MCP server for programmable financial agreements on X Layer."};
const api="https://nweta-api.delealufejoel.workers.dev";
const repo="https://github.com/ometere123/nweta-";

export default function DevelopersPage(){
  return <Shell width="reading">
    <PageIntro kicker="Nweta Developers" title="Build financial authority into your application." lede="Evaluate the live policy circuits over HTTP, compose your own from the design library, and give agents a scoped way to pay. Everything below runs today, with its status stated plainly.">
      <nav aria-label="On this page" className="cta"><a href="#api">Public API</a><a href="#sdk">SDK</a><a href="#cli">CLI</a><a href="#mcp">MCP</a><a href="#contracts">Contracts</a></nav>
    </PageIntro>

    <h2 id="api">Public API <Status kind="live"/></h2>
    <p>No key is needed. Requests are limited to 120 a minute per client, and 20 evaluations a minute. A <code>429</code> response includes <code>Retry-After</code>.</p>
    <div className="table-wrap"><table className="evidence-table"><caption>Endpoints</caption><thead><tr><th scope="col">Method and path</th><th scope="col">Purpose</th></tr></thead><tbody>
      <tr><td className="mono">GET /health</td><td>Service status and configured capabilities</td></tr>
      <tr><td className="mono">GET /v1/circuits</td><td>The six registered circuits, their fields, outputs, state and dependencies</td></tr>
      <tr><td className="mono">POST /v1/circuits/:id/evaluate</td><td>Read-only <code>eval</code> or <code>step</code> on X Layer mainnet, after the circuit’s identity is verified</td></tr>
    </tbody></table></div>
    <pre tabIndex={0}><code>{`# Circuit 42: is 5 ≤ 9? Two 32-bit fields, least-significant bit first.
curl -s -X POST ${api}/v1/circuits/42/evaluate \\
  -H 'Content-Type: application/json' \\
  -d '{"inputs":"0x0500000009000000"}'
# → {"circuitId":"42","block":"…","output":"0x01","source":"X Layer mainnet eth_call"}`}</code></pre>
    <p>Pack inputs in field order, least-significant bit first: bit <var>i</var> goes in byte <var>i</var> ÷ 8 at position <var>i</var> mod 8. <code>packFields</code> in <a href={`${repo}/blob/main/frontend/lib/circuit-io.ts`}>circuit-io.ts</a> is a 15-line reference implementation.</p>

    <h2 id="sdk">SDK <Status kind="live">On npm</Status></h2>
    <p>Five packages make up the developer kit, all published at version 0.1.0:</p>
    <ul>
      <li><a href="https://www.npmjs.com/package/@nweta/policy-sdk"><code>@nweta/policy-sdk</code></a>: the library, with type declarations.</li>
      <li><a href="https://www.npmjs.com/package/@nweta/cli"><code>@nweta/cli</code></a>: the <code>nweta</code> command.</li>
      <li><a href="https://www.npmjs.com/package/@nweta/mcp"><code>@nweta/mcp</code></a>: a local stdio MCP server.</li>
      <li><a href="https://www.npmjs.com/package/@nweta/tools"><code>@nweta/tools</code></a>: integrations for the OpenAI Agents SDK and LangGraph.</li>
      <li><a href="https://www.npmjs.com/package/@nweta/signer"><code>@nweta/signer</code></a>: the restricted local signing session. It is the only package that signs, using a dedicated encrypted keystore and session limits. There is no hosted signing.</li>
    </ul>
    <p>The SDK uses your own signer and holds no keys. The OpenAI integration inherits a <code>tar</code> advisory from <code>@openai/agents</code>, which has no upstream fix yet. The default install and LangGraph are unaffected. See the <a href={`${repo}/blob/main/docs/NPM-RELEASE.md`}>release notes</a>.</p>
    <pre tabIndex={0}><code>{`npx @nweta/cli circuits                       # registered mainnet circuits
npx @nweta/cli simulate C02 '{\"amount\":40000000,\"cap\":50000000}'   # local simulation
npm install @nweta/policy-sdk`}</code></pre>
    <pre tabIndex={0}><code>{`import {Nweta, amountUnits, originals} from "@nweta/policy-sdk";
const nweta = new Nweta({publicClient, walletClient, chainId: 196});
amountUnits("0.25");              // 250000 exact micro-USDC, throws if inexact
await nweta.verifyDecision({descriptor, input, prior, next, output, blockNumber});`}</code></pre>

    <h2 id="cli">CLI <Status kind="simulation">Local</Status></h2>
    <pre tabIndex={0}><code>{`node protocol/cli.mjs list                       # 24 primitive designs
node protocol/cli.mjs simulate C12 '{"used":90,"amount":10,"allowance":100,"delegated":1}'
node protocol/cli.mjs compile R02 manifest.json   # composition from verified child IDs`}</code></pre>

    <h2 id="mcp">MCP server for agents <Status kind="live">Hosted</Status></h2>
    <p>A hosted, read-only MCP server (Streamable HTTP) lets any agent discover policies, evaluate the registered circuits on mainnet, and check a payment intent against an agreement’s exact rules before its own signer acts. It holds no keys and can’t move funds. Connect from Claude Code:</p>
    <pre tabIndex={0}><code>{`claude mcp add --transport http nweta https://nweta-api.delealufejoel.workers.dev/mcp`}</code></pre>
    <p>Tools: <code>list_policies</code>, <code>list_registered_circuits</code>, <code>simulate_policy</code>, <code>evaluate_registered_circuit</code>, <code>check_payment_intent</code>, <code>inspect_agreement</code>. A runnable headless agent is in <code>examples/agent-guarded-payment.mjs</code>.</p>
    <p>A local stdio server lets an agent list policies and simulate them. It can’t authorise or send payments. Add it to any MCP client:</p>
    <pre tabIndex={0}><code>{`{
  "mcpServers": {
    "nweta": { "command": "node", "args": ["/path/to/nweta/protocol/mcp.mjs"] }
  }
}`}</code></pre>
    <p>Tools: <code>list_policies</code>, <code>simulate_policy</code>, and, when an operator configures a resource, a price-only <code>inspect_purchase</code> for x402.</p>

    <h2 id="contracts">Contracts and x402</h2>
    <ul className="ticks">
      <li>TapeOut processor <span className="mono">0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355</span>, circuits 38–43 <Status kind="live"/></li>
      <li><code>NwetaPolicyAccount</code>: owner, agent, approver, USDC, seven exact terms, task hash, payee and five circuit descriptors. Deployed once for the demonstration at <span className="mono">0xa10E…41e2</span> <Status kind="historical"/></li>
      <li>Scoped x402 purchases from an agreement account with the custom <code>nweta-receipt</code> scheme (<a href={`${repo}/blob/main/docs/X402.md`}>guide</a>). One real purchase and recovery <Status kind="historical"/>; replay and interruption cases <Status kind="fork"/>. The hosted seller is paused because its configured agreement’s agent is revoked; the published integration remains available. This is not universal x402 compatibility.</li>
    </ul>
    <p><Link className="button" href="/library">Browse the 28 designs</Link></p>
  </Shell>;
}
