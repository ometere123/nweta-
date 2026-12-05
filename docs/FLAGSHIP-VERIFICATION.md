# Flagship verification record

The release preserves the [deterministic circuit templates](flagship-shared.json), the original six-NAND C01 artifact and 28 logical policy designs.

| Artifact | Verification |
| --- | --- |
| Exact comparator | Canonical reduced ordered BDD equals the independent signed-borrow recurrence over all 32-bit input pairs. The reviewed implementation uses 157 NAND gates. |
| Exact sum-limit | Canonical reduced ordered BDD equals the independent recurrence including carry and overflow rejection over three 32-bit operands. The reviewed implementation uses 444 NAND gates. |
| Two-output agreement REF | Fork registration and descriptor verification checked actual child IDs and shapes. Independent model tests cover permitted and denied decisions and next brake state. This is distinct from the full-domain combinational certificates. |
| Settlement and recovery | Pinned X Layer mainnet forks exercised funded payments, isolated denials, approval, revocation, guardian recovery and closure. The replay verified 20 receipt vectors. |
| C01 | All 16 input vectors pass. The bytes and six separately reserved NAND are unchanged. |

Run `node protocol/benchmark-widths.mjs`, `node scripts/check-circuit.mjs`, `forge test --root contracts` and `node protocol/flagship-manifest.mjs`. Compare the regenerated manifest with [flagship-shared.json](flagship-shared.json). For SHA-256 comparison, use the committed LF bytes. Bound REF netlist hashes depend on actual registration receipts.

Run the [unsigned inventory rehearsal](DEPLOYMENT-ECONOMICS.md) for chain execution evidence. Fork IDs and transaction hashes cannot serve as mainnet evidence. The verification record is an engineering artifact and does not constitute an independent audit.
