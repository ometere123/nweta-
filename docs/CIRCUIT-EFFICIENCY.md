# Circuit efficiency and deployment options

> Exact SAT synthesis shows that the 5-NAND comparator step is minimal. For the 14-NAND three-operand step, no uniform cell of 11 NAND or fewer exists for eight of the twelve state codes. The selected 312-NAND `d8` graph and the rejected alternatives are documented in the [optimization review](OPTIMIZATION-REVIEW.md).

The [deployment economics audit](DEPLOYMENT-ECONOMICS.md) checked exact bytes against the attested OrderGuard inventory. Its results do not justify a circuit reuse discount.

The preferred two-output shared-arithmetic option is integrated into the hardened account. [Measured account-level fork results](RELEASE-CANDIDATE.md#shared-arithmetic-rehearsal) supersede the earlier direct-processor figures for whole-payment budgeting. The earlier option comparison below remains useful for matching workloads.

## What Fusebox’s budget covered

At Fusebox revision `ee7dfb54371922db4c2e8d8c51c2ab94b18dc7d5`, the launch script uses 0.0327 OKB and 0.30 USDT0 as fork-wallet starting balances, and labels the OKB amount the real budget. The script registers four circuits. The original deployment manifest lists IDs 15–18, totaling 243 NAND and one LATCH. At the OrderGuard rates used below, buying those transistors in two calls and paying four tape-out fees would cost 0.03092 OKB before gas. The 0.30 USDT0 is a separate token balance for the demonstration, including payment and fee activity. IDs 21–25 were added later. The nine-circuit inventory totals 380 NAND and three LATCH. [Launch script](https://github.com/0xdopewilly/fusebox/blob/ee7dfb54371922db4c2e8d8c51c2ab94b18dc7d5/contracts/script/launch.sh) · [Deployment manifest](https://github.com/0xdopewilly/fusebox/blob/ee7dfb54371922db4c2e8d8c51c2ab94b18dc7d5/deployments/xlayer-mainnet.json) · [Later deployment status](https://github.com/0xdopewilly/fusebox/blob/ee7dfb54371922db4c2e8d8c51c2ab94b18dc7d5/docs/STATUS.md)

## Equal-width comparison

Fusebox derives inputs in Solidity. Amount and accumulated spend are rounded up to install-specific units, saturated at 255, and compared with configured limits capped at 254. This conservative policy can reject a transfer that fits the exact remaining balance. For example, with one-token units and a two-token cap, spending 0.1 and then requesting 1.1 produces buckets 1 and 2. Settlement still moves actual token amounts. Its eight-bit arithmetic cost is therefore an engineering comparison, while its authorization at the rounding boundary differs from Nweta’s exact six-decimal predicates. [Socket implementation](https://github.com/0xdopewilly/fusebox/blob/ee7dfb54371922db4c2e8d8c51c2ab94b18dc7d5/contracts/src/libraries/Sockets.sol)

| Predicate | Width per unsigned input | Nweta existing builder | Carry candidate | Fusebox published |
| --- | ---: | ---: | ---: | ---: |
| Amount at most limit | 8 | 58 NAND | 37 NAND | 37 NAND |
| Used plus amount at most limit, with overflow rejection | 8 | 131 NAND | 108 NAND | 108 NAND |
| Amount at most limit | 32 | 226 NAND | 157 NAND | — |
| Used plus amount at most limit, with overflow rejection | 32 | 515 NAND | 444 NAND | — |

The comparison runs at 8, 16, 20, 24, 32 and 64 bits using the same predicate and input widths on both builders. It decodes the generated gates into reduced ordered binary decision diagrams with interleaved variables. It compares each canonical result against an independent signed-borrow recurrence. All 24 functions matched. This proves those finite-width combinational functions over their entire input domains under the implemented model. The REF cases are separate interpreter simulations. Fusebox’s Per-Payment Cap uses the 24-pin Daily Cap socket and ignores the spent byte. Its active numeric comparison therefore has the same 16 input bits as the eight-bit comparator benchmark.

Fusebox structurally hashes NANDs, removes dead gates and can merge signals that represent the same Boolean function. Its optimizer compares both outputs and latch next-state functions via exhaustive enumeration or canonical BDD equivalence, and rejects candidates when proof fails or exceeds its node budget. Its optimizer handles NAND and LATCH netlists. Nweta should certify optimized children before generating REF bytes, then verify closure, ordered input packing and packed next state through the actual processor. [Fusebox optimizer](https://github.com/0xdopewilly/fusebox/blob/ee7dfb54371922db4c2e8d8c51c2ab94b18dc7d5/circuits/src/optimize.ts) · [Symbolic rule verifier](https://github.com/0xdopewilly/fusebox/blob/ee7dfb54371922db4c2e8d8c51c2ab94b18dc7d5/circuits/src/symbolic.ts)

Fusebox reports about 2,400 gas per gate. Its four-fuse allowed payment measured 903,685 gas on a fork, or 1,220,786 for a fresh wallet, including its own fees, writes and token transfer. Nweta’s hardened fork payments were around 7.1 million gas and evaluate a wider native REF graph in addition to the standalone rules. Gate count, repeated child invocation, verification, events, and wallet accounting all contribute. Publishing one comparator and reusing it lowers registration costs. Execution still pays for every expanded REF invocation. [Fusebox gas measurements](https://github.com/0xdopewilly/fusebox/blob/ee7dfb54371922db4c2e8d8c51c2ab94b18dc7d5/docs/ARCHITECTURE.md)

The matched OrderGuard fork at block 77,698,498 returned the following zero-vector estimates. These include the intrinsic cost and calldata of a direct processor call. Account-level costs remain separate.

| Exact predicate and width | Existing / carry registration gas | Existing / carry evaluation gas |
| --- | ---: | ---: |
| Compare, 8 | 387,939 / 311,563 | 182,799 / 134,864 |
| Sum-limit, 8 | 577,497 / 512,390 | 352,006 / 299,463 |
| Compare, 32 | 847,035 / 651,188 | 580,663 / 423,029 |
| Sum-limit, 32 | 1,671,061 / 1,464,025 | 1,250,723 / 1,088,538 |

Fusebox also exercises an independent wallet model under random and scripted invariants with mutation checks. The circuit BDD checks here cover arithmetic functions. Equivalent deployed-account behavior still needs a separate invariant and mutation campaign. [Fusebox assurance](https://github.com/0xdopewilly/fusebox/blob/ee7dfb54371922db4c2e8d8c51c2ab94b18dc7d5/docs/ASSURANCE.md)

## Numerical profiles

The experimental SDK encoder accepts exact base-unit inputs and rejects remainders or range overflow. Compact uses 16-bit hundredths of a USDC, up to 655.35 USDC. Ordinary 32-bit micro-USDC preserves each base unit through 4,294.967295 USDC. The 64-bit candidate uses the same micro-USDC increment through 18,446,744,073,709.551615 USDC. The account must enforce each profile on every relevant amount and policy field. Compact accounts would need explicit handling of unsolicited dust and a rule that never ignores a residual balance for reserve or budget calculations. High-range accounts need widened inputs and a fresh REF gas budget. Neither profile changes the frozen settlement path.

## Processor trust

Fusebox verifies the factory registration and an allowlisted proxy code hash mapped to its beacon, then requires the beacon’s implementation to be attested. It rechecks the attestation during decisions, bounds gas and returndata, and refuses REF at listing. Registry administrators can attest replacement implementations. Nweta requires native REF and independently checks expected decisions and transitions. A candidate account should also pin reviewed factory and beacon identities, processor proxy code hashes, and evaluator implementations for the root and each reachable child. An unexpected upgrade should suspend payments while retaining the disclosed recovery and matured exit. Cache identical validated reads within a transaction where practical. Persistent verification shortcuts need a demonstrably immutable dependency. [Fusebox registry](https://github.com/0xdopewilly/fusebox/blob/ee7dfb54371922db4c2e8d8c51c2ab94b18dc7d5/contracts/src/FuseRegistry.sol) · [Fusebox wallet](https://github.com/0xdopewilly/fusebox/blob/ee7dfb54371922db4c2e8d8c51c2ab94b18dc7d5/contracts/src/FuseboxWallet.sol)

## Spend envelopes

At 0.0001 OKB per transistor, 0.00066 per mint, and 0.00130 per publication, the generated candidates price as follows. Numbers assume a fresh wallet, two pooled mint calls and one LATCH. They leave the original six NAND reserved. The gas reserve assumes a suggested ceiling of 0.05 gwei and provides a planning allowance for registration, descriptors, account deployment and demonstration. These are conditional envelopes, with no quote for additional network fees, USDC demo funds or DeWEB publication.

| OKB envelope | New publications | NAND + LATCH | Protocol payments | Execution gas reserve | Remaining contingency |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 0.05 | 4 | 185 + 1 | 0.02512 | 0.004 | 0.02088 |
| 0.10 | 5 | 632 + 1 | 0.07112 | 0.005 | 0.02388 |
| 0.15 | 6 | 1,005 + 1 | 0.10972 | 0.006 | 0.03428 |

- **0.05** uses exact contract-derived available spend and runs two 32-bit comparator calls, duplicate protection and the stateful brake through native REF. The account must derive the minimum of cap, remaining daily budget, funds above reserve and any remaining agent allowance. Underflow and invalid scope must fail closed. The approved amount is still in USDC base units. Scope, time, and remaining-amount arithmetic are contract facts, while TapeOut evaluates the exact amount and trusted-approval thresholds. This variant needs a new, reviewed account layout.
- **0.10** buys one shared 32-bit sum-limit circuit for budget, reserve and allowance and one shared comparator for timestamp bounds and the fixed agreement’s single trusted approver threshold. The native root evaluates allowance, time, duplicate and brake children. Separate calls verify budget and reserve with reordered inputs. Keep scoped delegation, independent safety checks, recovery and the original decision evidence. The general eight-vote quorum remains in the source portfolio. The fixed-term account currently supplies only one approver bit and requires one vote.
- **0.15** adds the full original C06 eight-vote, four-bit threshold circuit. Native R02 and shared arithmetic remain as in the 0.10 design. The extra general-purpose circuit preserves the reusable quorum semantics, while a genuine multi-approver agreement still requires contract and interface work.

The 0.10 design preserves the strongest combination of numerical TapeOut computation and the existing agreement model. Its two-output root contains 790 flattened gates compared with the current R02’s 963. Its extra brake output can replace the standalone C08 evaluation if the account checks the root’s brake output and next state against the independent transition and still emits verifiable proof. The one-output version costs 0.07092 OKB. The 0.05 root contains 343 flattened gates. All three budget designs retain 32-bit micro-USDC. Proposed root hashes depend on actual child IDs, and the currently reviewed account and candidate netlists remain frozen at the earlier revision. The current flagship costs 0.24792 OKB in protocol payments using the six held NAND, or 0.24852 OKB for a fresh wallet. The original 0.24782 estimate omitted one LATCH purchase. A complete new-account fork rehearsal, wallet gas verification and authority review are required before any registration decision.

| Candidate root | Fork root registration gas | Direct permitted step gas estimate |
| --- | ---: | ---: |
| Exact headroom | 481,478 | 1,139,052 |
| Shared arithmetic, one output | 615,329 | 2,320,939 |
| Shared arithmetic, explicit brake output | 616,069 | 2,326,088 |

The fork registered all candidate children before constructing each root from its emitted IDs. Matching allow and deny vectors confirmed the packed outputs and next state on OrderGuard. The second output adds 5,149 gas to this root sample. A standalone C08 sample was about 70,689 gas as an independent transaction in the frozen rehearsal. Subtracting those figures would not give an account-level saving because transaction overhead and descriptor verification differ. Per-operation attribution for metadata reads, hashing, REF traversal, input packing, state writes, logs and settlement still requires a deployment-equivalent account benchmark. An explicit DeWEB quote and a separate USDC funding requirement also remain open for the optimized account. The frozen fork used 2 USDC of demo funding.

Reproduce the comparison with `node protocol/benchmark-widths.mjs`. Pass the port of an Anvil X Layer mainnet fork to measure matched candidate gas locally and restore the snapshot afterward. Append `profiles` after the port to run the candidate REF roots with fork-issued child IDs. The full frozen flagship is separately reproducible with `node protocol/rehearse-registration.mjs <port>`.
