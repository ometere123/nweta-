import Link from "next/link";
import {Shell} from "../../components/site/Shell";
import {explorerTx,mainnetCircuits,processor,verifiedAtBlock} from "../../lib/mainnet-evidence";

const repo="https://github.com/ometere123/nweta-/blob/main";
const modules=[
  {name:"Protocol",path:"/protocol",action:"Read how terms are enforced",detail:"See how exact integer inputs reach NAND, LATCH and native REF circuits."},
  {name:"Pay",path:"/app",action:"Practise a payment",detail:"Review a demo recipient and amount before sending. The demo moves no USDC."},
  {name:"Agents",path:"/agents",action:"Read an agent mandate",detail:"Review the recipient, task, allowance and expiry an agent may act within, then see how the agent’s own signer accepts them at /agents/accept."},
  {name:"Agreements",path:"/app/agreements",action:"Prepare and test an agreement",detail:"Draft fixed-term terms, save them, and test a payment against live circuit 43. Creating new agreements on mainnet is switched off."},
  {name:"Studio",path:"/studio",action:"Author and simulate a rule",detail:"Change exact inputs and inspect a candidate circuit’s output and next state locally."},
  {name:"Library",path:"/library",action:"Search the 28 designs",detail:"Browse 24 primitive designs and four native compositions, including the shared agreement variant."},
  {name:"Proof",path:"/circuits",action:"Evaluate live circuits",detail:"Run the six registered circuits on X Layer mainnet and see outputs, state and dependencies."},
  {name:"Developers",path:"/developers",action:"Read the developer guide",detail:"Public evaluation API, SDK, CLI and MCP server, each with its status."},
];
const evidence=[
  ["Live on mainnet","Six registered circuits, and one deployed agreement account (0xa10E…41e2) that made 8 real USDC decisions: 0.22 USDC paid, 3 refused, all replayable on the Proof page."],
  ["Published on DeWEB","The Proof laboratory is stored on X Layer in circuit 43’s container (0x2a9d…28E9) as 38,521 bytes with SHA-256 0x844c…fb87, read back byte for byte, and bound to 43.2.272.tape until 2 December 2027. Resolution is verified on chain; a TapeKit browser visit has not been independently confirmed."],
  ["Live in production","Sign-in, saved preferences, contacts and drafts, with each person’s data isolated, plus a read-only MCP server for agents."],
  ["Local simulation","The policy lab and Studio evaluate circuits in your browser."],
  ["Fork-rehearsed","Interrupted-payment recovery and x402 cross-challenge replay rejection ran on local X Layer forks."],
  ["Switched off","After the controlled demonstration the agent revoked its authority and settlement was switched off again. Payments on this site are not live; the agreement stays open, holding 0.28 USDC, until its owner closes it after expiry."],
];

export default function JudgePage(){
  return <Shell width="reading">
    <h1>Money on your terms</h1>
    <p className="lede">People increasingly let software and agents spend for them. Nweta lets a person set the terms once: who may be paid, how much, until when, and what stops everything. Then the chain enforces those terms on every payment, for humans and agents alike.</p>
    <p className="callout">No wallet or payment is needed here. Mainnet items are real; everything else is labelled as production, simulation or fork rehearsal.</p>
    <p><Link className="button" href="/demo">Start with a live scenario</Link></p>

    <h2>What enforces the terms</h2>
    <p>Each payment decision is one evaluation of a TapeOut circuit built from <strong>312 NAND gates and one LATCH</strong>, registered as six circuits on X Layer mainnet.</p>
    <ul>
      <li><strong>Exact arithmetic.</strong> Amounts are 32-bit micro-USDC. A reusable 116-NAND block adds and compares eight bits at a time, and the root calls it four times, so no rounding or overflow slips through.</li>
      <li><strong>Native REF composition.</strong> The root invokes the brake, four sum blocks, two comparators for the agreement window and the duplicate guard directly, eight references in one decision.</li>
      <li><strong>Persistent LATCH protection.</strong> One violation latches the financial brake. Spending stays blocked until the owner resets it, even if an agent keeps trying.</li>
      <li><strong>Independent checks.</strong> The policy account recomputes every output in Solidity and rejects any mismatch, and anyone can replay a decision from its receipt.</li>
    </ul>

    <h2>Explore Nweta</h2>
    <ul className="judge-modules">
      {modules.map(module=><li key={module.name}>
        <h3>{module.name}</h3>
        <p>{module.detail}</p>
        <Link href={module.path}>{module.action}</Link>
      </li>)}
    </ul>

    <h2 id="mainnet">Registered on X Layer mainnet</h2>
    <p>The complete agreement circuit graph is registered on the TapeOut processor <code>{processor}</code>: six circuits, 312 NAND and one LATCH. Receipts, ownership, exact netlist bytes and evaluation vectors were verified from mainnet at blocks {verifiedAtBlock[1].toLocaleString("en-US")} and {verifiedAtBlock[2].toLocaleString("en-US")}. The on-chain descriptors and settlement account are not yet deployed, so payments remain demonstrations.</p>
    <ul className="judge-modules">
      {mainnetCircuits.map(circuit=><li key={circuit.id}>
        <h3>Circuit {circuit.id}: {circuit.name}</h3>
        <p>{circuit.role}</p>
        <p>{circuit.shape}. All {circuit.vectors} checked vectors match.</p>
        <a href={explorerTx(circuit.hash)} rel="noreferrer" target="_blank">View registration in block {circuit.block.toLocaleString("en-US")}</a>
      </li>)}
    </ul>
    <p><Link className="button" href="/circuits">Evaluate them on mainnet</Link></p>

    <h2>Kinds of evidence</h2>
    <dl className="live-result">
      {evidence.map(([term,detail])=><div key={term}><dt>{term}</dt><dd>{detail}</dd></div>)}
    </dl>
    <a className="line" href={`${repo}/docs/RELEASE-CANDIDATE.md`}>Read the release evidence</a>
  </Shell>;
}
