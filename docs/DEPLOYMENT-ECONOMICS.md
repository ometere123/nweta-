# Deployment economics

**Status: release hold.** All amounts are planning calculations or fork measurements. Mainnet signing, broadcasting, spending and publication require separate approval.

## Exact-byte reuse

Run `node protocol/audit-reuse.mjs` for a read-only scan of the sole processor attested by the release descriptor. At X Layer block 77,702,281, OrderGuard used implementation `0x977f217887e085d298cb3819cdad5a0ee35f29b2`. The audit read 34 circuits and compared dimensions, state counts, flattened gate counts and exact netlist bytes against the four flagship primitives. It found no exact matches. The factory listed 486 processors. The other 485 were outside the attested scope, so this result provides no network-wide equivalence claim or reuse discount. REF bindings must use verified child registrations. [TAP-02](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-02.md)

The evidenced inventory remains four primitives and one REF root, with 632 NAND, one LATCH and five descriptors. The five descriptors include two sequential REF entries pointing to the same comparator descriptor. Existing C01 inventory is separately reserved. The connected-wallet creator uses the accepted account constructor directly and introduces no factory deployment.

## Spend categories

| Category | Evidence and calculation |
| --- | --- |
| Irrecoverable registration value | 633 transistors × 0.00010 OKB + two mint fees × 0.00066 OKB + five registration fees × 0.00130 OKB = **0.07112 OKB**. |
| Execution gas | Per-transaction measurements and limits are exported by the inventory rehearsal. Historical accepted settlement and recovery rehearsals used about 47 million gas excluding fork-only minting. At a working assumption of 0.05 gwei this is about **0.00235 OKB** before per-transaction headroom and any L1 or operator fees. |
| Optional irrecoverable publication | A prior read-only opener call quoted **0.08000 OKB**. DomainBinding returned zero monthly fee at that checkpoint. Container opening and publication gas must be measured using the exact artifacts. |
| Demonstration float | **2.000010 USDC** over the accepted fork scenario, including 10 micro-USDC sent after closure. |
| Demo seller or payee proceeds | **0.60 USDC** settled in the accepted CLI rehearsal. |
| USDC recovered by owner | **1.400010 USDC** returned through matured closure and a late-deposit sweep in the same scenario. |

The completed recovery run exported 31 operations, using **47,132,826 gas** against **57,114,131 gas** in transaction limits. The fork oracle returned zero for all L1 and operator values queried. At a cap of 0.05 gwei, the resulting settlement-only transaction limit is **0.07397570655 OKB** including registration. The rehearsal gas at 0.02 gwei implies approximately **0.07206265652 OKB** in actual registration plus execution costs. A 0.075 OKB settlement envelope leaves **0.00102429345 OKB** beyond the measured transaction limits. This is a fork-derived proposal basis. Recheck current oracle fees, gas estimates, balances and receipt-derived calldata before presenting a signable version. Each sender needs its own native gas balance. No verified subsidy, existing authorized container, or compatible processor reuse is included.

Adding one new container raises the fork-derived account figure to **0.15397570655 OKB** before publication gas, domain checks or messaging. The **0.155–0.160 OKB** ecosystem target remains preliminary until those operations are measured.

## Reproduce the unsigned inventory

Run a dedicated localhost Anvil fork pinned to X Layer block 77,702,281, then run `node protocol/rehearse-registration.mjs <port> inventory`. Save the JSON line with the `settlementInventory` key locally. It includes exact unsigned calldata, sender, target, native value, estimated and used gas, gas limit, assumed gas price cap, pinned-oracle L1 and operator values and receipt topics. It excludes fork-only USDC mint setup and includes ordinary token deposits. Receipt-derived identifiers and constructor addresses are specific to the fork. Rebuild dependent calls from verified real receipts if the owner later authorizes mainnet deployment.

The first recovery export lost upstream connectivity. A fresh local fork using a second upstream completed the full export at the same pinned block. Its local log is `test-results/nweta-settlement-inventory-recovery.log`, SHA-256 `facfc3d90ee91f044bee5c9b3f2b0efae6f13966824be68e363bd376381491fb`. Verify each pending transaction by hash before any retry. Never repeat a mint, tape-out, deployment or transfer simply because receipt polling timed out.

DeWEB publication, TapeKit resolution, TapeSend, complete gas-limit verification and external deployment approvals remain open. See [the release hold](RELEASE-CANDIDATE.md).
