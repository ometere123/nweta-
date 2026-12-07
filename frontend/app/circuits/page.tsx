import {Shell} from "../../components/site/Shell";
import LiveCircuits from "../../components/LiveCircuits";
import { processor } from "../../lib/mainnet-evidence";

export const metadata = { title: "Live circuits" };

export default function CircuitsPage() {
  return <Shell width="reading">
    <h1>Live policy circuits</h1>
    <p className="lede">Evaluate the agreement’s registered circuits on X Layer mainnet. Each result is a read-only call to the TapeOut processor at the latest block.</p>
    <p className="callout"><strong>Live mainnet evaluation.</strong> These calls read registered circuits on processor <code>{processor}</code>; they sign nothing and move no funds. No payment happens here. A controlled mainnet payment demonstration is complete, and settlement is now switched off.</p>
    <h2>How they compose</h2>
    <p>The agreement root (43) is 813 gates from 312 NAND and one LATCH. It invokes the brake (39), the sum-limit block (40) four times for exact 32-bit micro-USDC arithmetic, the comparator (42) twice for the agreement window, and the duplicate guard (38), all through native REF. The wrapper (41) reuses block 40 for budget and reserve checks.</p>
    <LiveCircuits />
  </Shell>;
}
