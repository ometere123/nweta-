import Link from "next/link";
import {Shell,PageIntro} from "../../components/site/Shell";
import {Status} from "../../components/site/Status";
import {ProofExplorer} from "../../components/ProofExplorer";
import {NotificationInbox} from "../../components/NotificationInbox";
import {mainnetCircuits,explorerTx,processor,verifiedAtBlock} from "../../lib/mainnet-evidence";

export const metadata={title:"Proof",description:"How a Nweta payment decision is made, recorded and independently verified."};

export default function ProofPage(){
  return <Shell>
    <PageIntro kicker="Nweta Proof" title="Don’t take our word for any decision." lede="Every recorded decision is a pure function of facts you can see. Search the mainnet demonstration, open a decision, and replay it against the same circuit."/>
    <section aria-labelledby="explore-h"><h2 id="explore-h">Payment explorer</h2><ProofExplorer/></section>
    <section aria-labelledby="notices-h"><h2 id="notices-h">TapeSend notices <Status kind="historical"/></h2><NotificationInbox/></section>
    <section className="split" aria-labelledby="anatomy-h">
      <div><h2 id="anatomy-h">The anatomy of a decision</h2><p>Here is what a deployed agreement records for each payment, and what you can check today.</p></div>
      <ol className="clauses">
        <li><span><strong>The facts</strong>Spent so far, amount, allowance, the time, the dates, repeat and brake flags, packed into 197 bits. <Status kind="live">Inspectable now</Status></span></li>
        <li><span><strong>The rule</strong>Circuit 43 on the TapeOut processor, whose netlist bytes, owner and shape are checked before every evaluation. <Status kind="live"/></span></li>
        <li><span><strong>The answer</strong>Two output bits (payment allowed, brake allows) and the brake’s next state. <Status kind="live"/></span></li>
        <li><span><strong>The second opinion</strong>The account recomputes the relevant results in Solidity and refuses on any mismatch. <Status kind="historical"/></span></li>
        <li><span><strong>The receipt</strong>A DecisionProof event holds the inputs, prior state, next state and output, ready to replay. <Status kind="live"/></span></li>
      </ol>
    </section>
    <section className="band" style={{paddingInline:0}} aria-labelledby="verify-h">
      <h2 id="verify-h">Verify one yourself</h2>
      <p>Any X Layer RPC will do. This calls the agreement root with an agent paying 0.5 of a 2 USDC allowance (1.2 already spent) inside its dates:</p>
      <pre tabIndex={0}><code>{`cast call ${processor} \\
  "step(uint256,bytes,bytes)(bytes,bytes)" 43 0x00 <inputs> \\
  --rpc-url https://rpc.xlayer.tech`}</code></pre>
      <p>Take the exact <code>&lt;inputs&gt;</code> from the technical view of any <Link href="/demo">scenario</Link>, or call the public API, which first checks the circuit’s identity:</p>
      <pre tabIndex={0}><code>{`curl -X POST https://nweta-api.delealufejoel.workers.dev/v1/circuits/43/evaluate \\
  -H 'Content-Type: application/json' -d '{"inputs":"0x…","state":"0x00"}'`}</code></pre>
    </section>
    <section className="band" style={{paddingInline:0}} aria-labelledby="reg-h">
      <h2 id="reg-h">The registered circuits</h2>
      <p>Registration receipts, ownership, exact netlist bytes and evaluation vectors were verified from mainnet at blocks {verifiedAtBlock[1].toLocaleString("en-US")} and {verifiedAtBlock[2].toLocaleString("en-US")}.</p>
      <div className="table-wrap"><table className="evidence-table"><caption>Six circuits, 312 NAND gates and one LATCH</caption><thead><tr><th scope="col">ID</th><th scope="col">Circuit</th><th scope="col">Shape</th><th scope="col">Vectors</th><th scope="col">Registration</th></tr></thead>
        <tbody>{mainnetCircuits.map(c=><tr key={c.id}><td>{c.id}</td><td>{c.name}</td><td>{c.shape}</td><td className="num">{c.vectors}/{c.vectors}</td><td><a href={explorerTx(c.hash)} target="_blank" rel="noreferrer">Block {c.block.toLocaleString("en-US")}</a></td></tr>)}</tbody></table></div>
      <div className="cta"><Link className="button" href="/circuits">Evaluate each circuit</Link><Link href="/library">Browse all 28 designs</Link></div>
    </section>
    <section className="band" style={{paddingInline:0}} aria-labelledby="not-h">
      <h2 id="not-h">What a live evaluation is not</h2>
      <p>A read-only evaluation shows what a circuit decides. It is not a payment and not a settlement receipt. The official demonstration agreement made real USDC decisions on mainnet: 0.22 USDC paid and three payments refused on-chain, each with its own transaction and DecisionProof events listed in the explorer above. The agent’s authority has since been revoked through the authorised operator command, and a later agent attempt was refused. The agreement is not closed: 0.28 USDC remains in the account under the owner’s policy, and the owner can call close() after the term ends (2026-12-20 16:00 UTC) to return it.</p>
    </section>
  </Shell>;
}
