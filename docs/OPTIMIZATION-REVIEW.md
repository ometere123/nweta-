# Independent optimization review

**Outcome.** The **312-NAND modular candidate** (`d8`) is the best verified architecture. It keeps the flat 157-NAND comparator and splits only the sum-limit into 8-bit blocks. The root invokes those blocks directly. Its pooled settlement ceiling on a fresh fork is **0.04340518125 OKB**, compared with 0.07397570655 OKB for the accepted flat release. That is 41% less. Exact 32-bit micro-USDC behavior, native REF, the persistent LATCH and every account control are unchanged. The accepted 632-NAND flat graph remains a supported, reproducible fallback, and the account accepts either pinned graph. Stage 1 (C07 and C08) is unchanged and still unapproved. No mainnet signing, broadcasting, registration, deployment or expenditure took place.

All measurements below come from fresh localhost Anvil forks of X Layer mainnet at block 77,726,791, using a synthetic sender. The machine-readable record is [optimization-results.json](optimization-results.json), with SHA-256 `05ea277151cf75c7eedb0a5d9b8e10cfb1a66542d8e3972e3be6216beec815a3`.

## 1. Where the cost comes from

The accepted flat human payment used 5,802,902 gas when reproduced in this review. The breakdown follows from the descriptor and processor measurements.

| Component | Approximate gas | Notes |
| --- | ---: | --- |
| Native evaluation: root step | 2.29–2.44M | 790 flattened gates through five REF children |
| Native evaluation: budget and reserve | 2 × ~1.07M | Two standalone 444-gate sum-limit runs |
| Native evaluation: threshold comparator | ~0.40M | One standalone 157-gate run |
| Descriptor verification | ~0.90M | The root (~476k) plus separate sum (×2) and comparator verification on every run |
| Account logic, storage, events, transfer | remainder | Includes four `DecisionProof` events and the balance-checked transfer |

Native gate evaluation dominates, at about 2,400 gas per evaluated gate across roughly 1,835 gates per payment. Verification is the second-largest cost and was partly redundant.

## 2. Transaction-local verification reuse (adopted)

Previously, each of the four `run` calls re-verified its descriptor tree. The root verified the comparator twice, and the sum-limit and comparator were verified again outside the root.

- `PolicyCircuit.verifyBounded` now verifies each distinct child descriptor once per call. Every REF record is still matched against the child's processor, ID, input and output widths. A different descriptor in a repeated slot is still rejected (`testRepeatedChildStillMatchesEveryRefRecord`).
- `PolicyCircuit.runPreverified` evaluates without re-verifying. It grants no authority. Accounts may rely on it only after `verify()` succeeds within the same call frame, with no state-changing call in between.
- In shared mode, the account calls `compositeCircuit.verify()` once per decision. That covers the constructor-bound sum-limit and comparator. In modular mode, the standalone sum wrapper sits outside the root's closure, so the account also verifies the wrapper. Processor attestation, exact netlist hashes, dimensions, gas caps and canonical output checks still run on every decision. Nothing is cached across transactions. `testSharedAccountReverifiesOnEveryDecision` shows that a metadata change after deployment fails closed on the next decision without consuming the nonce.

| Flat account | Accepted | With reuse |
| --- | ---: | ---: |
| Root `verify()` estimate | 496,854 | 437,387 |
| Human payment gas | 5,802,902 | 5,381,152 (−7.3%) |
| Pooled settlement ceiling | 0.07397570655 OKB | 0.07378910720 OKB |

## 3. Arithmetic investigation

### Exact cell synthesis

I wrote a SAT-based exact NAND synthesizer ([research/exact-synthesis](../research/exact-synthesis)) and ran it with CaDiCaL through python-sat. Results are in [results.json](../research/exact-synthesis/results.json).

- **Comparator step** `q' = MAJ(!a, z, q)`: the minimum is **5 NAND** for both carry polarities and 6 when the polarity alternates. The flat 157-NAND comparator is therefore optimal at cell level, so modularizing it buys nothing.
- **Three-operand borrow step** for `used + amount <= limit`, with borrow B ∈ {0,1,2}: the current cell uses 14 NAND, a 9-NAND full adder plus a 5-NAND compare step. Eight of the twelve state encodings, up to bit swap, are UNSAT at 11 NAND, and two are UNSAT at 12. At most 2 NAND per bit (64 total) could be saved, and that bound is unproven. The search was stopped when it began starving the fork. Carry-save and subtract-then-compare reformulations also come to 14 NAND per bit.

Conclusion: the remaining large registered-inventory saving comes from sharing one sum block through REF, not from better per-bit logic.

### Hybrid and direct-REF composition

| Profile | Description | NAND | Registrations | Protocol value | Root step max (804 samples) | Headroom to 3.0M | Human payment gas | Disposition |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| flat | Accepted 444 + 157 | 632 | 5 | 0.07112 | 2,440,103 | 18.7% | 5,381,152 | Fallback |
| d16 | Flat comparator, root calls two 16-bit sum blocks | 424 | 6 | 0.05162 | 2,510,902† | 16.3% | 5,940,492 | Passes, but costs more than d8 |
| **d8** | Flat comparator, root calls four 8-bit sum blocks | **312** | 6 | **0.04042** | **2,595,231** | **13.5%** | **6,176,745** | **Selected candidate** |
| h16 | Flat comparator, 16-bit sum wrapper | 421 | 6 | 0.05132 | 2,687,379† | 10.4% | 5,978,778 | Dominated by d8 |
| h8 | Flat comparator, 8-bit sum wrapper | 309 | 6 | 0.04012 | 2,771,614† | 7.6% | 6,221,501 | Rejected: below 10% headroom |
| h4 | Flat comparator, 4-bit sum wrapper | 253 | 6 | 0.03452 | 2,857,791‡ | 4.7% | — | Rejected: below 10% headroom |
| d4 | Direct 4-bit blocks | — | — | — | — | — | — | Rejected: 12 direct children exceed the 8-child bound |
| full 16/8/4 | Codex modular comparator and sum | 348/196/120 | 7 | — | — | — | — | Rejected earlier: bounded runs revert or have no headroom ([HIERARCHICAL-REF](HIERARCHICAL-REF.md)) |

† 84 samples. ‡ six samples, measured before verification reuse. Protocol value uses 0.0001 OKB per transistor, two 0.00066 mint fees and 0.0013 per tape-out, before gas.

The root-step figures are full `step` transaction gas, including about 22k of intrinsic and calldata gas. The evaluator's 3,000,000-gas cap applies only to the processor call. For both flat and d8, the 804-sample maximum equals the 84-sample maximum and is attained at the all-ones extreme vector. This supports, but does not prove, a worst-case bound. The release criterion used here was at least 10% headroom below the evaluator cap over at least 80 samples, including all-zero and all-one vectors, with every bounded descriptor `run` passing. d16, d8 and h16 meet it, and d8 is the cheapest of those.

**Why direct REF helps.** The root reaches the sum blocks with one less invocation layer, which removes the wrapper's nested-call and REF-dispatch overhead from the 3M-capped root evaluation. Budget and reserve still run the standalone wrapper as separate, separately capped evaluations (about 1.38M each). d8 uses exactly eight direct root children: brake, four sum blocks, two comparators and the duplicate guard. That is the descriptor's maximum. No resource limit was raised.

**Output-copy elimination** was reviewed. TAP-02 reads trailing signals, and the existing builders already omit the copy bank when the result is the final gate. Removing the remaining copies would change C07 and C08 bytes or the root's output order, so it was not pursued.

## 4. Equivalence and assurance for d8

- `node --test protocol/hierarchical.test.mjs`: BDD certificates over the full 2^96 and 2^64 domains for the modular sum wrapper and the flat comparator. For each hybrid and direct profile, the root output and next state match the accepted flat root on 2,007 structured and random 197-bit inputs × 2 prior states. The structured cases are concentrated on overflow and equality boundaries. Carry-swap and REF-shape mutations are rejected. All 44 protocol tests pass.
- Forge: 30 of 30. `testModularSumGraphSettlesAndBindsSharedBlocks` checks that the wrapper and root must share one block descriptor. It also checks human settlement, isolated agent denial with a latched agent brake, all three root output and next-state mutations, and fail-closed metadata changes.
- Fork, `NWETA_ARITHMETIC=d8 node protocol/rehearse-registration.mjs <port> inventory`: actual OrderGuard registration of all six circuits from receipt-derived IDs, six native root vectors, the 33-row settlement inventory, protected x402 purchase, same-purchase retry and overpriced-quote rejection, human and agent settlement, approval-dependent payment, isolated denial, revocation, brake reset, guardian recovery and approver rotation, matured exit and late-deposit recovery. Twenty decision vectors replayed at their receipt blocks.
- Browser: connected injected-wallet Playwright flow on a d8 fork fixture, `tests/agreement-fork.spec.ts`, desktop project: 1 passed. It covers creation, funding, consent, agent and human payments, exact approval, revocation, guardian rotation and closure.
- `docs/modular-shared.json` pins the d8 template's netlist hashes and REF bindings. CI diffs it like the flat manifest.

Not yet done for d8: CI on the pushed commit, a physical wallet extension and microphone, hosted x402, and an independent audit. These also remain open for the flat release.

## 5. Deployment economics

All maxima use the 0.05 gwei EIP-1559 cap with 20% gas-limit headroom. They exclude contingency and TapeSend.

| Profile | Protocol value | Registration gas | Descriptor gas | Account deploy gas | Settlement ceiling | Ceiling with DeWEB* | Pooled shortfall vs 0.01373568005 OKB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Accepted flat | 0.07112 | 3,391,265 | 9,455,748 | 4,593,424 | 0.07397570655 | 0.15449332730 | 0.06024002650 |
| Flat with reuse | 0.07112 | 3,391,265 | 8,337,784 | 4,682,984 | 0.07378910720 | 0.15430672795* | 0.06005342715 |
| **d8** | **0.04042** | 2,949,465 | 10,000,413 | 4,691,004 | **0.04340518125** | **0.12392280200*** | **0.02966950120** |

Registration, descriptor and account gas come from the benchmark runs. Settlement ceilings come from the separate 31- and 33-row inventory rehearsals. Repeated-child reuse also lowers the cost of descriptor construction, which verifies at deployment.

\* Adds the previously measured DeWEB increment of 0.08051762075 OKB. This is an estimate, not a re-measurement.

**Phasing.** Stage 1 is unchanged: C07 and C08, with a maximum of 0.00555993820 OKB and no top-up needed. For d8, Stage 2 mints **297 NAND** and no LATCH. It then registers the sum block, the sum wrapper (bound to the confirmed block ID), the comparator and the direct root (bound to all confirmed child IDs). Stage 2 protocol value is **0.03556 OKB** before gas, against 0.06626 OKB for flat. Against Stage 1's minimum remaining balance of 0.00817574185 OKB, the Stage 2 protocol-only shortfall is **0.02738425815 OKB**; flat's is 0.05808425815 OKB. Phasing adds one 0.00066 OKB mint fee plus about 0.0000055 OKB of gas compared with pooling. The Stage 2 ceiling must be re-rehearsed from actual Stage 1 IDs before any approval request.

**Long-term execution.** A d8 payment uses about 0.80M more gas than flat with reuse, and 0.37M more than the accepted flat account. At the 0.05 gwei cap, that is about 0.00004 OKB per payment. The 0.0304 OKB lower settlement ceiling would take about 760 payments at the cap, or about 1,900 at the sampled 0.02 gwei price, to offset. Registration is a one-time irrecoverable payment, so d8 is the cheaper choice for the competition and any modest-volume deployment.

**Against Fusebox.** d8 registers 312 NAND and one LATCH across six circuits. That is fewer than Fusebox's current nine-circuit inventory of 380 NAND and three LATCH. Fusebox quantizes to 8-bit buckets, while d8 keeps exact 32-bit micro-USDC with overflow rejection. Fusebox's original four-circuit launch (243 NAND) remains smaller, but its workload is not equivalent.

## 6. Rejected approaches

| Approach | Reason |
| --- | --- |
| Modular comparator | Already optimal at 5 NAND per bit. Modularizing it adds REF overhead to three evaluations per payment. |
| h8, h4 | Root-step headroom of 7.6% and 4.7% is below the 10% criterion. |
| d4 | 12 direct children exceed the descriptor bound of eight. |
| Raising `MAX_CALL_GAS`, verification gas, depth or child count | Not done. A cheaper candidate passes within the existing bounds. |
| Persistent verification cache | Unsafe across processor upgrades. Reuse is limited to a single call frame. |
| Folding budget and reserve into the root | Would put roughly 1,700 gates into one 3M-capped evaluation. Infeasible. |
| Exact-headroom contract derivation (0.05 envelope) | Moves the budget and reserve subtraction into Solidity and requires a new account layout. Deferred, because d8 achieves most of the saving while keeping all three arithmetic predicates in TapeOut. |

## 7. Recommendation

1. Treat **d8** as the selected release candidate, pending CI on the pushed commit and owner approval. Keep flat as the fallback; both graphs are pinned and accepted by the same account bytecode.
2. Stage 1 remains as prepared, and it is still unapproved. Do not execute it without explicit owner approval of that exact stage and ceiling.
3. After a verified Stage 1, prepare a d8 Stage 2 from the actual C07 and C08 IDs and re-rehearse it on a fresh fork. Then request a separate approval with its own ceiling.

## Reproduce

```text
anvil --fork-url https://rpc.xlayer.tech --fork-block-number 77726791 --port 8591 --chain-id 196
node protocol/benchmark-hierarchical.mjs 8591 0 d16 d8 h16 h8 --accounts      # NWETA_GAS_SAMPLES=400 for the wide sweep
NWETA_ARITHMETIC=d8 node protocol/rehearse-registration.mjs 8591 inventory
NWETA_ARITHMETIC=d8 node protocol/rehearse-registration.mjs 8591 browser       # then the agreement-fork Playwright spec
node --test protocol/*.test.mjs && (cd contracts && forge test)
python research/exact-synthesis/cells.py 12                                      # requires python-sat
```
