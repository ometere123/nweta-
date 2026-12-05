# Deployment economics

**Status: release hold.** All amounts are planning calculations or fork measurements. Mainnet signing, broadcasting, spending and publication require separate approval.

**Current candidate.** The [optimization review](OPTIMIZATION-REVIEW.md#5-deployment-economics) measured a 33-row fork inventory for the 312-NAND `d8` graph with a pooled settlement ceiling of **0.04340518125 OKB**. About 0.12392280200 OKB is estimated with one DeWEB container. The pooled shortfall against the 0.01373568005 OKB deployer balance is 0.02966950120 OKB before contingency. With transaction-local verification reuse, the flat graph's ceiling is 0.07378910720 OKB. The historical flat figures below remain valid for the earlier bytecode.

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

The optional DeWEB run used **0.08051762075 OKB** under its fork-derived limits, including the one-time opening fee, three file chunks, fallback selection and zero-value domain activation. Combining both measured sequences gives **0.15449332730 OKB** before contingency, any rechecked fees and TapeSend. This supports the **0.155–0.160 OKB** target for settlement plus DeWEB. TapeSend remains outside the measured total.

## Reproduce the unsigned inventory

Run a dedicated localhost Anvil fork pinned to X Layer block 77,702,281, then run `node protocol/rehearse-registration.mjs <port> inventory`. Save the JSON line with the `settlementInventory` key locally. It includes exact unsigned calldata, sender, target, native value, estimated and used gas, gas limit, assumed gas price cap, pinned-oracle L1 and operator values and receipt topics. It excludes fork-only USDC mint setup and includes ordinary token deposits. Receipt-derived identifiers and constructor addresses are specific to the fork. Rebuild dependent calls from verified real receipts if the owner later authorizes mainnet deployment.

The first recovery export lost upstream connectivity. A fresh local fork using a second upstream completed the full export at the same pinned block. Its local log is `test-results/nweta-settlement-inventory-recovery.log`, SHA-256 `facfc3d90ee91f044bee5c9b3f2b0efae6f13966824be68e363bd376381491fb`. Verify each pending transaction by hash before any retry. Never repeat a mint, tape-out, deployment or transfer simply because receipt polling timed out.

## Optional publication inventory

Run `node protocol/build-web.mjs`, then `node protocol/rehearse-deweb.mjs <local-port> <fork-root-id>` against the browser fixture. The script requires localhost Anvil, validates ownership and the processor's factory index, and restores its snapshot. The recovery run opened one container on the same attested flagship root, verified its ERC-6551 token binding, published 34,157 bytes, activated the fork name `40.2.272.tape`, and read back identical bytes through SiteRegistry. The artifact SHA-256 is `2beba007a060c06a2fb79d0a8943f876ec7da7484ed7746625c25707f65c041a`. The local log `test-results/nweta-deweb-recovery.log` includes unsigned calldata and gas evidence for all six operations. Its SHA-256 is `a3fbee33add94f10433f4ce26b7ad5c040b9ff180cf6387f4c34f83d837a17f8`.

The rehearsal checked the on-chain name, token binding, fallback and content used by a resolver. Public TapeKit resolution, TapeSend, live gas-limit verification and external deployment approvals remain open. See [the release hold](RELEASE-CANDIDATE.md).

## Final-sprint read-only checks

`node protocol/check-ecosystem.mjs` compared two independent X Layer RPCs at block 77,725,797. SiteRegistry and DomainBinding matched the published TAP-10 implementation addresses. The TapeSend hub pointed to `0xf6b86f44bd039bacc8d3670971d556202d579261`, while TAP-10 lists `0xdCC57797089eBD9f26e686379A4323f353a3F9C6`. The observed implementation runtime hash was `0x3857c713f83a7659641fffa2e5f10d1e43962954115773d49b01eb815f524b9e`. The check failed closed. TapeSend remains excluded from the ceiling until the implementation's provenance, authorization, payload matching and fees can be independently verified. [TAP-10 deployments](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-10.md)

The deployer held **0.01373568005 OKB**. The gas price read was **20,000,001 wei**. Registration remained **0.00130 OKB** per circuit. Transistor price remained **0.00010 OKB** each. DomainBinding's monthly fee and the sampled oracle L1 and operator fees were zero. These read-only checks do not reserve fees or authorize expenditure.

| Role in the fork inventory | Native limit at 0.05 gwei |
| --- | ---: |
| Deployer and initial owner | 0.07324214165 OKB |
| Agent | 0.00069987385 OKB |
| Approver | 0.00000335265 OKB |
| First guardian | 0.00001106620 OKB |
| Second guardian | 0.00000389320 OKB |
| Replacement owner | 0.00001537900 OKB |

The recorded deployer balance was **0.05950646160 OKB** below its fork-derived settlement allocation, before contingency. Publication requires an additional **0.08051762075 OKB** allocated to the container owner. Account funding remains a separate USDC transfer.
