# Targeted security review: d8 release and verification reuse

Scope: `PolicyCircuit.sol` and `NwetaPolicyAccount.sol` at the d8 [release freeze](release-freeze.json), and `contracts/script/DeployPolicy.s.sol`. This is an internal review, not an independent audit.

## Findings

| # | Severity | Finding | Status |
| --- | --- | --- | --- |
| 1 | Release-blocking | `DeployPolicyDescriptor` accepted at most five REF children, but the d8 root has eight. The root could not have been deployed with the reviewed script. | Fixed: the script now accepts up to eight, the same bound the descriptor constructor enforces |
| 2 | Informational | `runPreverified` is public and skips descriptor verification. Its output is the processor's raw evaluation and grants no authority, the same as calling the processor's `eval` or `step` directly. | Documented in NatSpec. The SDK, proof reader and frontend do not call it, and they replay against verified metadata |

No other material defects were found.

## Checks

- **Closure before evaluation.** `runPreverified` is called only from `_run`, and only when `sharedArithmetic` is set. `_run` is reached only through `_checks`, whose callers are `execute` and the view `preview`. In shared mode, `_checks` calls `compositeCircuit.verify()` before the first evaluation. In modular mode it also calls `budgetCircuit.verify()`, because the wrapper is outside the root's REF closure. The constructor binds the budget, reserve and quorum descriptors to that closure: the wrapper equals the budget and reserve descriptor, root children 1–4 equal the wrapper's single block descriptor, and root children 5–6 equal the comparator. These descriptors are immutable. Legacy accounts still call `run`, which verifies on every call.
- **No invalidation window.** `_checks` is `view`. Every external call between verification and evaluation is a STATICCALL: `balanceOf`, descriptor reads and processor `eval` and `step`. The token transfer happens in `execute` only after all decisions and independent checks. The `lock` modifier prevents reentry.
- **No persistent cache.** Verification state is a memory array local to one `verifyBounded` frame. Nothing is written to storage or transient storage. Every decision re-runs attestation, metadata, netlist-hash and closure checks (`testSharedAccountReverifiesOnEveryDecision`).
- **Every REF slot matched.** Reuse is keyed by descriptor address and skips only the recursive call. Each record's processor, ID, input width and output width are still compared with the descriptor, and the child count must match. A different descriptor in a repeated slot is rejected (`testRepeatedChildStillMatchesEveryRefRecord`). A wrapper whose block differs from the root's block is rejected (`testModularSumGraphSettlesAndBindsSharedBlocks`).
- **Provenance.** Descriptors pin the factory address and code hash at construction. `verify` pins the OrderGuard proxy, beacon and implementation code hashes and the beacon's implementation pointer. It also checks the exact netlist keccak, dimensions and same-processor REF records. The account pins exact gate counts for each accepted graph: 469/157/813 with 116-gate blocks for d8, and 444/157/790 for the flat fallback.
- **Independent output checks.** `execute` recomputes budget, reserve, threshold, delegation, violation, brake and composite results in Solidity. It reverts with `UnexpectedOutput` on any mismatch in the root's two output bits or its next state. All three root mutations are rejected in both graphs.
- **Recovery independence.** `close`, `recoverLateDeposit`, the brake resets and guardian recovery never call the processor. They pass with the processor unavailable (`testProcessorOutageAllowsResetAndOnlyMaturedExit`).

## Gas evidence and its limits

The 804-sample sweep (400 random input vectors plus all-zero and all-one, each with both brake states) measured the d8 root `step` between 2,466,382 and 2,595,231 transaction gas. That is about 13.5% below the 3,000,000 evaluator cap. Flat measured 2,313,879–2,440,103.

This is empirical evidence only. It is not a worst-case bound. The processor's per-input gas behavior was not derived from its source, sampling cannot cover the 2^198 input space, and the all-ones maximum is an observation rather than a proof. A processor upgrade would change gas, but `verify` would then fail closed on the implementation hash. Resource limits were not changed. If an evaluation exceeds its cap, the decision reverts without consuming the nonce. Matured exit and recovery remain available.
