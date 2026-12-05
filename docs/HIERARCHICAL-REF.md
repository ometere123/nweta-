# Bounded hierarchical REF investigation

> **Superseded selection.** The [independent optimization review](OPTIMIZATION-REVIEW.md) keeps the flat comparator and applies 8-bit blocks only to the sum-limit, with the root invoking the blocks directly. That 312-NAND `d8` profile passes the evaluator gate with 13.5% headroom and the full fork, browser and recovery rehearsal. The measurements below remain valid for the fully modular profiles.

**Release baseline.** The accepted 632-NAND flagship and its Stage 1 unsigned proposal at `44d4b17ed2027d96d12765d91ddd55b23ec5e1cb` remain the fallback. Stage 1 is unapproved. This investigation uses a synthetic sender on a local X Layer fork and does not use the six reserved C01 NAND.

## Exact arithmetic

The two reusable blocks carry comparison state and addition state across least-significant-first sections. The full-width wrappers retain 32-bit inputs, and the sum wrapper rejects overflow before accepting the comparison. The account-facing root retains both authorization and brake outputs. C07 and C08 bytes are unchanged.

| Block width | Registered NAND | Registered LATCH | Registrations | Flattened root gates | Protocol value |
| ---: | ---: | ---: | ---: | ---: | ---: |
| Flat | 632 | 1 | 5 | 790 | 0.07112 OKB |
| 16 | 348 | 1 | 7 | 825 | 0.04532 OKB |
| 8 | 196 | 1 | 7 | 841 | 0.03012 OKB |
| 4 | 120 | 1 | 7 | 873 | 0.02252 OKB |

The counts distinguish hardware burned during publication from gates executed through native REF. The values use 0.00010 OKB per transistor, two mint fees of 0.00066 OKB and 0.00130 OKB per tape-out. A phased deployment adds one NAND mint fee of 0.00066 OKB plus gas.

Run `node --test protocol/hierarchical.test.mjs` to reproduce the six full-domain BDD certificate checks and 2,000 deterministic sampled operand triples per width, plus explicit equality and overflow boundaries. The symbolic interpreter descends into bytecode REF records, preserving their slot ordering. It compares the exact functions with an independent signed-borrow recurrence. The tests reject a swapped two-output carry bank and a mismatched child shape. The proof applies to the modeled combinational arithmetic over the full finite input domain. Stateful brake behavior and processor resource use are separate checks.

## Native benchmark

Run a dedicated localhost Anvil X Layer fork at block 77,726,791 and `node protocol/benchmark-hierarchical.mjs <port> 8 16 4 0 --accounts`. Width zero is the flat control. The tool verifies OrderGuard, registers actual child IDs from local receipts, checks bytes and ownership, measures native step and bounded descriptor execution, and restores each snapshot. Descriptor or deployment failures are recorded as evidence. Account benchmarking changes only the three constructor gate-count constants in a temporary source copy. The benchmark source and bytecode do not replace release artifacts.

### 8-bit gate

OrderGuard registered all seven circuits for 0.03012 OKB on the fork. Six native calls reproduced the model's output and next state. Native transaction gas ranged from 3,010,927 to 3,178,465. Recursive descriptor verification estimated 859,917 gas including transaction overhead, and a same-shape wrong child was rejected. The unchanged descriptor's bounded `run` passed two cases and reverted on four. This independently fails the existing evaluator gate. No experimental account payment or release ceiling is inferred for this variant.

The root invokes the comparator wrapper twice and the sum wrapper once. Their child calls repeat with different inputs and carry values on every invocation. EIP-150 forwarding and nested call overhead therefore matter even when native gate logic is equivalent. The direct transaction measurements include intrinsic gas, while `PolicyCircuit.run` separately applies its actual 3,000,000 evaluator cap after verifying metadata. Raising the caller's transaction limit cannot override that cap. A transaction-local descriptor cache could avoid repeating proven metadata checks, but would not reduce the evaluator's native nested calls or resolve the demonstrated reverts. No provenance checks were removed.

### 16-bit account candidate

All six bounded root samples passed, including maximum-word and overflow cases. Direct native transaction gas ranged from 2,790,918 to 2,958,456 including intrinsic gas. Root verification estimated 695,507 gas and bounded root execution estimated 3,485,250–3,658,144 gas including verification. The same-shape wrong child was rejected.

The isolated account changed only its constructor graph dimensions. On the fork it deployed for 4,902,562 gas and replayed all 20 vectors across five decisions. The state checks confirmed that the agent's denial latched its brake independently of the human's.

| Decision | Gas used |
| --- | ---: |
| Human settlement | 7,230,570 |
| Agent settlement | 7,172,634 |
| Agent denial | 7,140,711 |
| Missing-approval denial | 7,166,430 |
| Approved human settlement | 7,203,625 |

This is the feasible follow-up candidate. Passing six representative evaluations near the cap establishes neither a worst-case bound over runtime inputs nor the connected-wallet, recovery, closure and x402 acceptance required for release. Preserve the accepted 632-NAND release and do not replace its browser bytecode or deployment manifest.

### 4-bit gate

All seven circuits registered and direct native evaluations matched the model. The highest observed native transaction used 3,617,509 gas. Recursive root verification estimated 1,186,372 gas, and the wrong-child mutation was rejected. All six bounded root evaluations reverted, leaving no account settlement baseline or release budget for this variant.

## Deployment decision

Keep the **632-NAND flagship** for delivery. Stage 1 remains the same four unsigned transactions under the **0.00555993820 OKB** proposal. Its outcome supplies actual C07/C08 IDs only after verified mainnet receipts. The remaining flat sequence is one 617-NAND mint, comparator and sum-limit tape-outs, then the native root based on all four confirmed child IDs. After that come the five descriptors and shared account, verified terms and controls, separate demo funding and the optional DeWEB container.

| Profile | Registration gas | Descriptor count and deployment gas | Root verification estimate | Release disposition |
| --- | ---: | --- | ---: | --- |
| Flat | 3,391,265 | 5, 9,455,748 | 496,854 | Accepted fallback |
| 16-bit | 3,280,061 | 7, 13,498,195 | 695,507 | Experimental account passed sampled payments and replay |
| 8-bit | 2,925,732 | 7, 13,813,367 | 859,917 | Four bounded cases reverted |
| 4-bit | 2,862,817 | 7, 14,513,632 | 1,186,372 | All six bounded cases reverted |

At the rechecked deployer balance of 0.01373568005 OKB, the pooled **protocol-value-only** shortfalls are 0.05738431995 OKB flat, 0.03158431995 OKB for 16-bit, 0.01638431995 OKB for 8-bit and 0.00878431995 OKB for 4-bit. These omit account, gas and other participant balances. Only the accepted flat release has a full settlement inventory. Its fork-derived pooled limit is **0.07397570655 OKB** for settlement or **0.15449332730 OKB** including one DeWEB container before contingency and TapeSend. The incremental pathway costs one additional 0.00066 OKB mint fee plus gas, so a future full-phase limit must be refreshed rather than copying the pooled figure. No alternative mainnet ceiling is proposed for the three hierarchical variants.

At 20,000,001 wei per gas, the 16-bit measured account, descriptor, registration and five-payment subtotal is **0.04647189582 OKB**. Adding 914,725 gas from the flat rehearsal's remaining setup, recovery and closure calls projects **0.04649019032 OKB** for settlement. Adding the measured publication value and gas at the same price projects **0.12666026351 OKB** with DeWEB. Those are experimental estimates using borrowed ancillary measurements, not verified totals or gas caps. The 8-bit and 4-bit cases can only price registration and descriptors at **0.03045478200** and **0.02286752900 OKB** respectively at the same gas price, because they failed the account evaluator gate.

The same-fork flat control used 2,289,123–2,384,001 gas in direct native samples. All six bounded calls passed. Its human, agent, over-cap denial and approved calls used 5,800,408, 5,744,448, 5,706,594 and 5,766,478 gas respectively. The native data and per-operation gas for all four variants are in [the fork benchmark record](hierarchical-ref-results.json). The record SHA-256 is `8ecdc4e3d210ed169358b7fda2e81adc3bcc6653be4246993f69fdc2c440dc06`.
