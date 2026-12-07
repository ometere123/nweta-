import Link from "next/link";
import {Shell} from "../../components/site/Shell";
import {explorerTx,mainnetCircuits,processor,verifiedAtBlock} from "../../lib/mainnet-evidence";

const repo="https://github.com/ometere123/nweta-/blob/main";
const modules=[
  {name:"Protocol",path:"/protocol",action:"Read how terms are enforced",detail:"See how exact integer inputs reach NAND, LATCH and native REF circuits."},
  {name:"Pay",path:"/app",action:"Practise a payment",detail:"Review a demo recipient and amount before sending. The demo moves no USDC."},
  {name:"Agents",path:"/agents",action:"Read an agent mandate",detail:"Review the recipient, task, allowance and expiry an agent may act within, then see how the agent’s own signer accepts them at /agents/accept."},
  {name:"Agreements",path:"/app/agreements",action:"Prepare and test an agreement",detail:"Draft fixed-term terms, save them, and test a payment against live circuit 43. Create a live agreement at /agreements."},
  {name:"Studio",path:"/studio",action:"Author and simulate a rule",detail:"Change exact inputs and inspect a candidate circuit’s output and next state locally."},
  {name:"Library",path:"/library",action:"Search the 28 designs",detail:"Browse 24 primitive designs and four native compositions, including the shared agreement variant."},
  {name:"Proof",path:"/circuits",action:"Evaluate live circuits",detail:"Run the six registered circuits on X Layer mainnet and see outputs, state and dependencies."},
  {name:"Developers",path:"/developers",action:"Read the developer guide",detail:"Public evaluation API, SDK, CLI and MCP server, each with its status."},
];
const account="0xa10Ee1fDCB412e5e5B65C79644A1FAA248E741e2";
const explorerAddress=(a:string)=>`https://www.okx.com/web3/explorer/xlayer/address/${a}`;
// The controlled financial demonstration (Proposal B), in order. Actor is who signed each transaction.
const receipts:[string,string,string,string][]=[
  ["Owner","Funds the agreement with 0.50 USDC","funded","0x146e140d1852c4c5f145846933199d7541fb1edf8fda59de097ccdb8b9beb827"],
  ["Agent (Claude Code)","Accepts the exact terms","accepted","0xe848731d32e37384798de920582d524ab14afc54ba046b4140caf48e09683b6c"],
  ["Owner","Pays 0.02","paid","0x17a6753b463ad0b1cec6612acbfd825c0b19b407c5c79dc6b5cc27dcc348757b"],
  ["Agent (Claude Code)","Pays 0.03","paid","0xe5e1d24311869fa1dc8ad46b5fa92e1f418fc74b40eef61112315b1217ee2abb"],
  ["Agent (Claude Code)","Buys one x402 resource for 0.01","paid, redeemed once","0x280c515276912832a8a31ee79ae7c0cb3216b30f6524b6d769a40058d66b18c5"],
  ["Owner","Tries 0.15 without approval","refused","0x5c226b940435ffe3df50947c14aaef8f7d42817917facd372a5fa8b475144c91"],
  ["Human approver (Privy)","Approves that exact 0.15 intent","approved","0xe4504f36fd13159baed523b387a56b2816a72ea47e8d85099041fe3e3a403752"],
  ["Owner","Pays the approved 0.15","paid","0xb38c56a702adbe778dc34cba997c9b343f1290fc7226ea8b649bb3a4feed4ced"],
  ["Owner","Tries 0.21, over the 0.20 cap","refused, brake latched","0xdd8fda38429408ad5118cede4966d691d81acea3d14e8fd7aa953d0f36e0d350"],
  ["Owner","Tries 0.01 while latched","refused","0x969909c1f8a3eb16ae2b77c5f315ffdb6b8c51a8468acb78af2fa22cc09e4c04"],
  ["Owner","Resets the brake","reset","0x23543b7f64b0b2a43da3bfe50029f81a680559b7dac9f5c76fc23d93651b3843"],
  ["Owner","Pays 0.01 after the reset","paid","0xe44ca657e34d9a41ca03eb25cb1721fce69bb0d24adc998623b72711bd7650b0"],
  ["Agent key (operator command)","Revokes the agent’s authority","revoked","0xd31a6012b819a05ef9a6264a5390474cc2684c7a2d14022c4ecb7ed7bec473ec"],
];
const evidenceLinks:[string,string,string][]=[
  ["Verified mainnet agreement",explorerAddress(account),"NwetaPolicyAccount on X Layer, deployed in block 77,819,788"],
  ["Public Proof explorer","/proof","All 12 indexed events for the agreement, refreshed every five minutes"],
  ["Claude Code transcripts",`https://github.com/ometere123/nweta-/tree/main/docs/proposal-b-agent`,"Unedited stream-json records of the agent’s runs: accept, pay, x402 purchase and the two refusals by its session limits"],
  ["32 matching circuit replays",`${repo}/docs/proposal-b-agent/replay-summary.txt`,"Every decision replayed with npx @nweta/cli@0.1.0 verify; raw outputs in docs/proposal-b-agent/replay"],
  ["DeWEB publication (TapeKit)","https://43-2-272.tapekit.org/proof","The Proof laboratory served from chain by the TapeKit gateway, which reports it verified against chain"],
  ["TapeSend notices","/proof#notices-h","Seven public notices of the demonstration’s historical events, sent on mainnet from circuit 43’s container; each digest verified in the browser"],
  ["DeWEB publication record",`${repo}/docs/deweb-publication.json`,"Seven receipts, the 38,521-byte readback, SHA-256 and binding expiry"],
  ["Full evidence table",`${repo}/docs/SUBMISSION-EVIDENCE.md`,"Every claim with how it was evidenced"],
];
const packages=["policy-sdk","cli","mcp","tools","signer"];
const evidence=[
  ["Live on mainnet","Six registered circuits, and one deployed agreement account (0xa10E…41e2) that made 8 real USDC decisions: 0.22 USDC paid, 3 refused, all replayable on the Proof page."],
  ["Published on DeWEB","The Proof laboratory is stored on X Layer in circuit 43’s container (0x2a9d…28E9) as 38,521 bytes with SHA-256 0x844c…fb87, read back byte for byte, and bound to 43.2.272.tape until 2 December 2027. Resolution is verified on chain, and the TapeKit gateway serves it at 43-2-272.tapekit.org/proof and reports it verified against chain. The bare root returns 404 because the file is stored as /index.html."],
  ["TapeSend notices","Seven public TapeSend messages on mainnet (0.000022725 OKB) announce historical demonstration events to the agreement’s inbox: acceptance, approval required, a verified receipt, the brake activating and resetting, a refusal and the revocation. Each arrived once and its digest verifies. They are not current requests and carry no authority; the hub implementation is trusted by owner decision, not audited."],
  ["Live in production","Sign-in, saved preferences, contacts and drafts, with each person’s data isolated, plus a read-only MCP server for agents."],
  ["Local simulation","The policy lab and Studio evaluate circuits in your browser."],
  ["Fork-rehearsed","Interrupted-payment recovery and x402 cross-challenge replay rejection ran on local X Layer forks."],
  ["Live today","Anyone can create, fund and manage their own agreement on X Layer, signing every transaction themselves. The quick-pay workspace remains a practice preview that moves no USDC."],
  ["Historical demonstration","The demonstration agreement is revoked but not closed: it holds 0.28 USDC until its owner closes it after expiry. The hosted x402 seller, bound to that agreement, is paused."],
];

export default function JudgePage(){
  return <Shell width="reading">
    <h1>Money on your terms</h1>
    <p className="lede">People increasingly let software and agents spend for them. Nweta lets a person set the terms once: who may be paid, how much, until when, and what stops everything. Then the chain enforces those terms on every payment, for humans and agents alike.</p>
    <p className="callout">No wallet or payment is needed here. A real, controlled financial demonstration has been completed on X Layer mainnet; new agreements are now live for anyone to create and sign. Mainnet items are real; everything else is labelled as production, simulation or fork rehearsal.</p>
    <p><Link className="button" href="/demo">Start with a live scenario</Link></p>

    <h2 id="demonstration">The mainnet financial demonstration</h2>
    <p>One fixed-term agreement, <a href={explorerAddress(account)} rel="noreferrer" target="_blank"><code>0xa10E…41e2</code></a>, was funded with 0.50 USDC and exercised on mainnet. Terms: a 1.00 USDC budget, a 0.20 USDC per-payment cap, approval required above 0.10 USDC, a 0.30 USDC agent allowance, valid 6 to 20 December 2026. 0.22 USDC was paid, three payments were refused on chain, and the agent then revoked its authority. The agreement is revoked but not closed: 0.28 USDC stays under the owner’s policy until the owner closes it after expiry.</p>
    <div className="table-scroll"><table className="evidence-table">
      <thead><tr><th>Signed by</th><th>Action</th><th>Result</th><th>Receipt</th></tr></thead>
      <tbody>{receipts.map(([who,what,result,hash])=><tr key={hash}><td>{who}</td><td>{what}</td><td>{result}</td><td><a href={explorerTx(hash)} rel="noreferrer" target="_blank">{hash.slice(0,10)}…{hash.slice(-4)}</a></td></tr>)}</tbody>
    </table></div>
    <h3>Check it yourself</h3>
    <ul className="evidence-links">
      {evidenceLinks.map(([label,href,detail])=><li key={label}><a href={href} rel="noreferrer" target={href.startsWith("/")?undefined:"_blank"}>{label}</a>: {detail}</li>)}
      <li>Published packages: {packages.map((name,i)=><span key={name}>{i?", ":""}<a href={`https://www.npmjs.com/package/@nweta/${name}`} rel="noreferrer" target="_blank">@nweta/{name}</a></span>)}, all 0.1.0</li>
    </ul>

    <h2>What enforces the terms</h2>
    <p>Each payment decision is one evaluation of a TapeOut circuit built from <strong>312 NAND gates and one LATCH</strong>, registered as six circuits on X Layer mainnet.</p>
    <ul>
      <li><strong>Exact arithmetic.</strong> Amounts are 32-bit micro-USDC. A reusable 116-NAND block adds and compares eight bits at a time, and the root calls it four times, so no rounding or overflow slips through.</li>
      <li><strong>Native REF composition.</strong> The root invokes the brake, four sum blocks, two comparators for the agreement window and the duplicate guard directly, eight references in one decision.</li>
      <li><strong>Persistent LATCH protection.</strong> A latching violation sets that actor’s brake, and its payments stay blocked until the owner resets it. On mainnet the owner’s 0.21 attempt latched the owner’s brake, the next 0.01 was refused, and the owner reset it.</li>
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
    <p>The complete agreement circuit graph is registered on the TapeOut processor <code>{processor}</code>: six circuits, 312 NAND and one LATCH. Receipts, ownership, exact netlist bytes and evaluation vectors were verified from mainnet at blocks {verifiedAtBlock[1].toLocaleString("en-US")} and {verifiedAtBlock[2].toLocaleString("en-US")}. The descriptors and the agreement account that use them were deployed on mainnet with the owner’s approval, and exercised in the demonstration above.</p>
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
    <a className="line" href={`${repo}/docs/SUBMISSION-EVIDENCE.md`}>Read the full submission evidence</a>
  </Shell>;
}
