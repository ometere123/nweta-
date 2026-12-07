import Link from "next/link";
import {Shell,PageIntro} from "../../components/site/Shell";
import {Status} from "../../components/site/Status";

export const metadata={title:"Protocol",description:"How Nweta enforces financial agreements: exact arithmetic, reusable circuits, a persistent brake and independent verification."};

export default function ProtocolPage(){
  return <Shell width="reading">
    <PageIntro kicker="Nweta Protocol" title="How the terms are enforced." lede="Nweta keeps the rules outside anyone’s reach: outside the agent’s, outside the app’s, and outside ours. Here is what that means in practice, from the plain version to the technical one."/>
    <h2>The short version</h2>
    <p>Your agreement is held by an account on X Layer. Before it pays, it asks a circuit, a fixed piece of logic registered on-chain, whether this payment fits the terms. If any part says no, the payment doesn’t happen. Nobody can change the circuit, and the account checks the circuit’s answer twice.</p>
    <h2>Who can do what</h2>
    <table className="evidence-table"><caption>Authorization boundaries</caption><thead><tr><th scope="col">Party</th><th scope="col">Can</th><th scope="col">Cannot</th></tr></thead><tbody>
      <tr><td>Owner</td><td>Set the terms, fund, revoke, reset the brake, recover with guardians</td><td>Bypass the circuit decision</td></tr>
      <tr><td>Agent</td><td>Request payments within the terms</td><td>Change the terms, pay anyone else, exceed its allowance or dates</td></tr>
      <tr><td>Approver</td><td>Approve one exact payment</td><td>Start a payment or move funds</td></tr>
      <tr><td>Nweta’s AI</td><td>Turn speech into a draft for you to review</td><td>Sign, approve or send anything</td></tr>
      <tr><td>Nweta (us)</td><td>Run this interface and API</td><td>Hold your keys or funds; there is no admin key</td></tr>
    </tbody></table>
    <h2>The technical version</h2>
    <ul className="ticks">
      <li><strong>Exact arithmetic.</strong> Amounts are 32-bit micro-USDC integers. A reusable 116-NAND block adds and compares eight bits with carry; the root uses it four times, so there is no rounding and no overflow.</li>
      <li><strong>Native REF composition.</strong> The root (circuit 43) invokes the brake, four sum blocks, two comparators and the duplicate guard: eight references, 813 gates evaluated from 312 NAND and one LATCH.</li>
      <li><strong>Persistent LATCH.</strong> Each actor’s brake state lives on-chain between payments. A latching violation, such as exceeding the single-payment cap, blocks that actor’s payments until the owner resets it. Not every refusal latches.</li>
      <li><strong>Independent verification.</strong> The account recomputes every output in Solidity and rejects any mismatch. A DecisionProof event records inputs, prior state, next state and output for anyone to replay.</li>
      <li><strong>Provenance.</strong> Descriptors are bound to exact netlist bytes and circuit IDs. The API verifies chain, shape, netlist hash and owner before any evaluation.</li>
    </ul>
    <h2>Security assumptions</h2>
    <p>Nweta relies on X Layer’s consensus, the TapeOut processor’s correct evaluation, the USDC contract, and your own key management through your wallet provider. The contracts have extensive tests, fork rehearsals and a controlled mainnet demonstration, but no independent third-party security audit. Agreements are live on X Layer: you deploy your own, fund it, and sign every payment, approval and revocation yourself. Nweta holds no keys and no funds.</p>
    <h2>Status</h2>
    <ul className="ticks"><li>Six circuits registered on mainnet <Status kind="live"/></li><li>Agreement account and USDC settlement: 13 demonstration transactions, 8 decisions, 32/32 matching replays <Status kind="historical"/></li><li>x402 purchase with durable redemption recovery <Status kind="historical"/>; replay and interruption cases <Status kind="fork"/></li><li>DeWEB publication, 38,521 bytes read back byte for byte <Status kind="live"/></li><li>Agreement creation, funding, signed payments, approval, revocation and closure <Status kind="live"/></li><li>Hosted x402 seller <Status kind="off">Paused</Status>: its agreement’s agent is revoked</li></ul>
    <div className="cta"><Link className="button" href="/proof">See the proof</Link><a href="/protocol/index.html">Open the policy lab</a><Link href="/developers">Developer guide</Link></div>
  </Shell>;
}
