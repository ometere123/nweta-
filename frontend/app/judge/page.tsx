import Link from "next/link";
import {explorerTx,mainnetCircuits,processor,verifiedAtBlock} from "../../lib/mainnet-evidence";

const repo="https://github.com/ometere123/nweta-/blob/main";
const modules=[
  {name:"Protocol",path:"/protocol/index.html",action:"Inspect the policy lab",detail:"See how exact integer inputs reach NAND, LATCH and native REF circuits."},
  {name:"Pay",path:"/app/send",action:"Try the guided payment demo",detail:"Review a demo recipient and amount before sending. The demo moves no USDC."},
  {name:"Agents",path:"/agreements",action:"Inspect scoped delegation",detail:"Review the recipient, task, allowance and expiry an agent may act within."},
  {name:"Agreements",path:"/agreements",action:"Open agreements",detail:"Create or inspect a fixed-term agreement once verified descriptors and a wallet are configured."},
  {name:"Studio",path:"/protocol/index.html",action:"Simulate a policy",detail:"Change exact inputs and inspect a candidate circuit’s output and next state locally."},
  {name:"Library",path:"/protocol/index.html",action:"Search the circuit catalog",detail:"Browse 24 primitive designs and four native compositions, including the shared agreement variant."},
  {name:"Proof",path:"/circuits",action:"Evaluate live circuits",detail:"Run the six registered circuits on X Layer mainnet and see outputs, state and dependencies."},
  {name:"Developers",path:`${repo}/docs/X402.md`,action:"Run the developer example",detail:"Reproduce the scoped x402 HTTP purchase on a local X Layer fork."},
];
const evidence=[
  ["Live on mainnet","Six registered circuits, evaluated by read-only calls on the Proof page."],
  ["Local simulation","The policy lab and Studio evaluate circuits in your browser."],
  ["Fork-rehearsed","Protected settlement, recovery, x402 and DeWEB ran on local X Layer forks."],
  ["Not yet live","Settlement contracts and the policy account are not deployed. No payment here is real."],
];

export default function JudgePage(){
  return <main id="main" className="reading">
    <nav aria-label="Judge navigation" className="agreement-nav">
      <Link className="wordmark" href="/">Nweta</Link>
      <Link href="/circuits">Live circuits</Link>
    </nav>
    <h1>Money on your terms</h1>
    <p className="lede">People increasingly let software and agents spend for them. Nweta lets a person set the terms once: who may be paid, how much, until when, and what stops everything. Then the chain enforces those terms on every payment, for humans and agents alike.</p>
    <p className="callout">No wallet or payment is needed here. Only the circuits listed under mainnet are live; everything else is labelled as simulation, fork rehearsal or not yet deployed.</p>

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
  </main>;
}
