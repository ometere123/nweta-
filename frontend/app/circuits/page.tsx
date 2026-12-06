import Link from "next/link";
import LiveCircuits from "../../components/LiveCircuits";
import { processor } from "../../lib/mainnet-evidence";

export const metadata = { title: "Live circuits · Nweta" };

export default function CircuitsPage() {
  return <main id="main" className="reading">
    <nav aria-label="Circuit navigation" className="agreement-nav">
      <Link className="wordmark" href="/">Nweta</Link>
      <Link href="/judge">Judge guide</Link>
    </nav>
    <h1>Live policy circuits</h1>
    <p className="lede">Evaluate the agreement’s registered circuits on X Layer mainnet. Each result is a read-only call to the TapeOut processor at the latest block.</p>
    <p className="callout"><strong>Live mainnet evaluation.</strong> These calls read registered circuits on processor <code>{processor}</code>; they sign nothing and move no funds. Settlement contracts are not deployed yet, so no payment here is real.</p>
    <h2>How they compose</h2>
    <p>The agreement root (43) is 813 gates from 312 NAND and one LATCH. It invokes the brake (39), the sum-limit block (40) four times for exact 32-bit micro-USDC arithmetic, the comparator (42) twice for the agreement window, and the duplicate guard (38), all through native REF. The wrapper (41) reuses block 40 for budget and reserve checks.</p>
    <LiveCircuits />
  </main>;
}
