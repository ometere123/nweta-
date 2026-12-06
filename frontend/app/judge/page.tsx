import Link from "next/link";
import {explorerTx,mainnetCircuits,processor,verifiedAtBlock} from "../../lib/mainnet-evidence";

const modules=[
  {name:"Protocol",path:"/protocol/index.html",action:"Inspect the policy lab",detail:"See how exact integer inputs reach NAND, LATCH and native REF circuits."},
  {name:"Pay",path:"/app/send",action:"Try the guided payment demo",detail:"Review a demo recipient and amount before sending. The demo moves no USDC."},
  {name:"Agents",path:"/agreements",action:"Inspect scoped delegation",detail:"Review the accepted recipient, task, allowance and expiry of a configured agreement."},
  {name:"Agreements",path:"/agreements",action:"Open agreements",detail:"Create or inspect a fixed-term agreement when verified descriptors and a wallet are configured."},
  {name:"Studio",path:"/protocol/index.html",action:"Simulate a policy",detail:"Change exact inputs and inspect the candidate circuit’s output and next state."},
  {name:"Library",path:"/protocol/index.html",action:"Search the circuit catalog",detail:"Browse 24 primitive designs and four native compositions, including the shared agreement variant."},
  {name:"Proof",path:"/protocol/index.html#receipt-form",action:"Replay a receipt",detail:"Verify the inputs, state and outputs of a policy-account transaction from a pinned block."},
  {name:"Developers",path:"https://github.com/ometere123/nweta-/blob/main/docs/X402.md",action:"Run the developer example",detail:"Reproduce the scoped x402 HTTP purchase on a local X Layer fork."},
];

export default function JudgePage(){
  return <main id="main" className="reading">
    <nav aria-label="Judge navigation" className="agreement-nav">
      <Link className="wordmark" href="/">Nweta</Link>
      <Link href="/app">Payment demo</Link>
    </nav>
    <h1>Money on your terms</h1>
    <p className="lede">Try payment review, inspect a human and agent agreement, and follow the evidence behind a TapeOut decision.</p>
    <p className="callout">The public preview uses demo payments and local simulation. Protected settlement, recovery and DeWEB publication were rehearsed on local X Layer forks. Only the circuits listed under mainnet below are live.</p>
    <h2>Explore Nweta</h2>
    <ul className="judge-modules">
      {modules.map(module=><li key={module.name}>
        <h3>{module.name}</h3>
        <p>{module.detail}</p>
        <Link href={module.path}>{module.action}</Link>
      </li>)}
    </ul>
    <h2 id="mainnet">Registered on X Layer mainnet</h2>
    <p>The complete agreement circuit graph is registered on the TapeOut processor <code>{processor}</code>: six circuits, 312 NAND and one LATCH. Receipts, ownership, exact netlist bytes and evaluation vectors were verified from mainnet at blocks {verifiedAtBlock[1].toLocaleString("en-US")} and {verifiedAtBlock[2].toLocaleString("en-US")}. The on-chain descriptors and settlement account are not yet deployed, so payments above remain demonstrations.</p>
    <ul className="judge-modules">
      {mainnetCircuits.map(circuit=><li key={circuit.id}>
        <h3>Circuit {circuit.id}: {circuit.name}</h3>
        <p>{circuit.role}</p>
        <p>{circuit.shape}. All {circuit.vectors} input and state vectors match.</p>
        <a href={explorerTx(circuit.hash)} rel="noreferrer" target="_blank">View registration in block {circuit.block.toLocaleString("en-US")}</a>
      </li>)}
    </ul>
    <a className="line" href="https://github.com/ometere123/nweta-/blob/main/docs/RELEASE-CANDIDATE.md">Read the release evidence</a>
  </main>;
}
