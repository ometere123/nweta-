# Nweta pre-mainnet release freeze

**Decision: hold.** This report records a hardening checkpoint. Mainnet signing, spending and publication require separate owner approval.

Tested implementation commit `6a189f13c7705bdd42f3c0b522f8863388f16338`. The evidence-only follow-up records this immutable revision without changing its contract, application or circuit sources.

The [circuit efficiency comparison](CIRCUIT-EFFICIENCY.md) evaluates lower-cost candidates without changing the frozen account or circuit manifest. The preferred candidate targets 0.10 OKB with a reusable exact sum-limit primitive, a shared comparator and a native REF root exposing brake evidence. It needs account integration, fresh end-to-end rehearsal, an independently checked maximum budget and release approval.

## Security changes

- Both accounts accept a proposal from a configured guardian when the owner key is unavailable. Guardians vote on a unique proposal ID and the 24-hour delay starts at quorum. Proposals expire after seven days. The currently authenticated owner can veto during that window. Guardian membership and threshold stay fixed while a proposal is active, and cancellation preserves enrollment.
- Policy-account recovery rotates the owner and approver, bumps the authority version and both nonce domains, and revokes existing delegation. The agreement terms and economic policies remain fixed. Choose independent guardians. A colluding quorum can rotate authority after the delay, and a compromised owner who remains online can veto.
- Human and agent attempts maintain separate nonces and brakes. Actual permitted agent spending still draws from the disclosed common budget. The owner can reset either brake with an explicit event during a processor outage. Every payment still requires TapeOut and the independent policy checks.
- For eligible payments the sum of the cap and reserve fits uint32. Saturating the circuit balance input at that upper bound preserves comparison correctness while keeping the ledger and token transfers exact.
- After the fixed term, the owner can close and reconcile the full remaining token balance through the original fixed-asset exit. Subsequent deposits can be recovered by the current owner. Migration via the matured owner exit is possible. In-term migration and unrestricted emergency withdrawals are disabled.
- Descriptors bound metadata read gas, response size, traversal depth and evaluator gas. They still rely on reviewed descriptor and processor provenance, with the account checking outputs independently. An upgraded evaluator can interrupt service. Issuer freezes, pauses, blacklists and token implementation changes can block payments and exits.

## Circuit artifacts and budget

`node protocol/release-manifest.mjs` regenerates [the candidate manifest](circuit-candidate.json). Primitive bytes and hashes are deterministic. R02 uses the stated child ordering but the final netlist hash depends on confirmed mainnet IDs. The checked-in files contain zero allocated mainnet circuit IDs.

At the observed OrderGuard fees, the flagship uses 2,367 NAND and one LATCH across eight registrations. The deployer holds six NAND. Additional transistors cost **0.23620 OKB**, two mint protocol fees cost **0.00132 OKB**, and eight registrations cost **0.01040 OKB**. The corrected protocol payment total is **0.24792 OKB**. The older 0.24782 OKB estimate omitted the LATCH purchase. A fresh fork wallet requires six extra NAND, explaining the **0.24852 OKB** fork value.

| Budget item | Evidence |
| --- | --- |
| Available deployer balance | 0.01373568005 OKB from the latest mainnet read |
| Minimum C01 evidence | Six NAND already held, 0.00130 OKB tape-out plus gas. No shared agreement or settlement in this option. |
| Flagship registration gas | 8,891,054 gas across two mints and eight tape-outs on the fork |
| Reusable descriptor deployment | 12,878,571 gas across eight descriptors on the first hardened fork run |
| Shared policy account deployment | 4,754,631 gas in the second run. The fixed-term rehearsal deploys directly. |
| Payment examples | 7,164,404 human, 7,118,430 agent, 7,081,922 denied in the second run. The script used the node estimate plus 20%, bounded by the block gas limit. |
| USDC demonstration | 2 USDC was funded on the fork. The recipient received 0.30 USDC. Closure returned 1.70 USDC and a later sweep returned 10 base units. |
| DeWEB and publication | Outside this execution sequence. Obtain a checked quote before including them. |
| Total maximum and contingency | Pending final transaction limits, current X Layer fee-oracle reads, wallet validation and a release scope decision. No spending cap has been proposed for this revision. |

The mainnet gas-price read was 20,000,001 wei. Fork execution gas is a measurement, and the final maximum must include any applicable L1 and operator fees as well as a settlement and publication budget.

The 47,889,012 gas subtotal for registration, contracts and three payments is approximately 0.000958 OKB at 0.02 gwei. Combined with the corrected protocol value, the subtotal is approximately 0.248878 OKB before authority setup, recovery, exits, publication and contingency.

| Circuit | Fork registration gas | Zero-vector evaluation estimate |
| --- | ---: | ---: |
| C03 | 1,688,161 | 1,250,723 |
| C04 | 1,671,061 | 1,250,723 |
| C06 | 1,271,642 | 924,770 |
| C07 | 223,740 | 59,934 |
| C08 | 241,498 | 70,689 |
| C12 | 1,676,958 | 1,255,346 |
| C13 | 1,399,407 | 1,033,362 |
| R02 | 545,742 | 2,648,644 |

R02 approaches the 3 million gas descriptor allowance, making actual processor benchmarks part of the release gate. A zero-vector estimate is a sample and provides no maximum over all inputs or future processor implementations.

## Remaining release gates

The fixed-term account, recovery and exact settlement have fork coverage. The existing Pay surface has guardian transaction entry points, and the SDK uses actor-scoped nonces. A full agreement setup and consent UI, agent delegation dashboard, wallet execution verification, complete Studio and Library workflow, independent security review, and the public judge deployment remain pending. The current report does not authorize any deployment.

The regression suites include deterministic finite circuit checks, an oversized-balance fuzz test and focused recovery, authority separation and outage checks. A complete invariant and mutation campaign and broader malicious-token coverage are still pending.

Two fresh local Anvil instances started from X Layer block 77,697,383. Both executed the protected payments, denial, all 15 receipt replays, quorum recovery without the old signer, expiry closure and late deposit sweep. Node estimates on the second run were 7,194,563, 7,181,254 and 7,190,319 gas for the three payments. This is an Anvil benchmark using the X Layer mainnet state, so production wallet execution still needs verification.

Local checks passed for 24 Solidity tests, 33 protocol and SDK tests, all 16 C01 vectors, frontend typecheck and build, two frontend unit tests and 10 Playwright tests. Candidate manifest SHA-256 over the committed LF bytes is `6c84397d5f88b2c19699411cf871a2d538c734f9fb34a362ba8482f84f4d1de4`.
