# Nweta pre-mainnet release freeze

**Decision: hold.** Mainnet signing, spending and publication require separate owner approval. Settlement plus a single DeWEB site is the lowest-cost rehearsed ecosystem option. TapeSend remains gated.

Controlled registration preparation is tracked in the [deployment journal](DEPLOYMENT-JOURNAL.md). Its current C07/C08 stage is separate from the superseded whole-release planning envelopes, and all later identifiers depend on verified receipts.

**Selected release: d8** (accepted by the owner). It has 312 NAND, one LATCH and six registrations, uses exact 32-bit micro-USDC and direct native REF, and keeps resource limits unchanged. The frozen artifacts are in [release-freeze.json](release-freeze.json) and [modular-shared.json](modular-shared.json), with evidence in the [optimization review](OPTIMIZATION-REVIEW.md) and the [security review](SECURITY-REVIEW-D8.md). The fork settlement ceiling is 0.04340518125 OKB. The 632-NAND flat graph ([flagship-shared.json](flagship-shared.json)) is the supported fallback, and the same account bytecode accepts either graph. No signing, registration or spending is authorized.

**Mainnet progress (latest).** Stage 2 is executed and verified. The full d8 graph is registered as circuits 38–43, owned by the deployer, with exact bytes and REF closure. Stage 2 spent 0.035607367862368393 OKB of its 0.03570501705 ceiling, leaving 0.002595550766993536 OKB with 6 NAND and 0 LATCH. The descriptors and account (Stage 3) are not deployed or approved, so live settlement is not available.

**Earlier.** Stage 1 is executed and verified: C07 is circuit 38 and C08 is circuit 39. The spend was 0.005532761 OKB, leaving 0.008202919 OKB, with 6 NAND and 0 LATCH. The d8 Stage 2 proposal ([xlayer-stage-two.json](xlayer-stage-two.json)) was rehearsed on a fork pinned at block 77,747,963 and is **unapproved**. Its maximum is 0.03570501705 OKB and its funding shortfall is 0.027502098420638071 OKB. Adding Stage 3 descriptor and account economics brings the remaining settlement maximum to 0.03671246555 OKB. After the owner's 0.030 OKB top-up, the balance is 0.038202918629361929 OKB, which covers both. The Stage 2 executor passed the final safety review, including fault-injection tests. Execution still requires approval. See the [journal](DEPLOYMENT-JOURNAL.md).

The [deployment economics report](DEPLOYMENT-ECONOMICS.md) tracks transaction-level verification and the lower expenditure targets. The [recovery handover](HANDOVER.md) distinguishes new local verification from the historical complete fork rehearsal below.

## Final-sprint release manifest

The accepted baseline is `0a9fd3021843d3a2583d7e67437d94e4c5b92119`. Both workflows passed on that revision. The final-sprint implementation is `39e60b23c3fb643825ae2190199151f76e2623aa`. It preserves the account and circuit bytes and adds hosted buyer attribution and a judge entry point. [Baseline application CI](https://github.com/ometere123/nweta-/actions/runs/47524700242) · [Baseline protocol CI](https://github.com/ometere123/nweta-/actions/runs/47524700019) · [Sprint application CI](https://github.com/ometere123/nweta-/actions/runs/47553909413) · [Sprint protocol CI](https://github.com/ometere123/nweta-/actions/runs/47553909306)

| Artifact | SHA-256 |
| --- | --- |
| Flagship templates | `4e0a54f020d5e2780591506abfdd0fd67dbb12c718e160542e3c08ad192b2c7e` |
| Browser deployment bytecode manifest | `507e74519b9637c9850622cc104c2944b4d5444b53c8bb563fd5d62b8bb0857c` |
| Fork-rehearsed DeWEB site | `2beba007a060c06a2fb79d0a8943f876ec7da7484ed7746625c25707f65c041a` |

The Chromium fork run used injected EIP-1193 test wallets to create and fund an agreement, accept delegation, settle human and agent payments, approve one exact intent, revoke delegation, rotate guardians' replacement authorities and close. Physical microphone input and third-party wallet extensions remain unverified. Local automation covers the existing financial model, output mutations and protection tests. This is unaudited demonstration infrastructure.

Hosted x402 verifies EIP-191 attribution by the scoped actor and checks exact settled USDC, finality, the quote's inclusion deadline and atomic replay binding. Migrations 0003 and 0004 are applied in production, and the seller passed 12/12 against the production purchase store (deterministic chain fixture). To enable it: deploy and verify Stage 3, supply the scoped production configuration and secret, and validate hosted rate limits and the RPC's historical and finalized reads before enabling the route. The buyer attribution signature is separate from payment and cannot authorize a transfer. [Hosted x402 configuration](X402.md)

### Deployment sequence and expenditure

1. Run Stage 1 (C07 and C08) only after owner approval of the refreshed proposal in the [deployment journal](DEPLOYMENT-JOURNAL.md). Verify each receipt. Then rehearse d8 Stage 2 on a fresh fork from the confirmed IDs: mint 297 NAND, then register the sum block, the wrapper, the comparator and the direct root. Request a separate approval for Stage 2.
2. Deploy and validate the six d8 descriptors and the account from the frozen bytecode. Configure guardians, accept delegation, and only then make the separately approved USDC transfers. Run the exact test intents and recovery operations approved by the owner. Capture receipts and verify all decision vectors.
3. If separately approved, open a single container from the confirmed root, publish the verified index in ordered chunks, set fallback, bind the name and verify bytes and resolution. TapeSend needs an independently attested implementation before adding it to this sequence.
4. For an uncertain transaction, query its receipt and the expected state before retrying. Resume from confirmed circuit IDs, deployed addresses or the published chunk count. Derive dependent calldata again from validated receipts and apply gas caps before signing.

Historical flat figures: registration plus settlement was about 0.07206265652 OKB at 0.02 gwei, with a 0.07397570655 OKB ceiling at a 0.05 gwei cap and 0.15449332730 OKB with DeWEB. **For d8, the fork settlement ceiling is 0.04340518125 OKB. About 0.12392280200 OKB is estimated with DeWEB, which must be re-measured on the d8 root before approval.** The mainnet deployer had **0.01373568005 OKB** at block 77,737,789. Each participant needs gas independently. Completing the release still requires live fee revalidation, receipt-derived calldata, owner authorization, a public URL and real submission footage. [Unsigned inventories and assumptions](DEPLOYMENT-ECONOMICS.md) · [Submission checklist](HACKATHON-SUBMISSION.md)

## Historical security and fork evidence

The original hardening checkpoint was `6a189f13c7705bdd42f3c0b522f8863388f16338`. The optimized shared layout uses the [four primitives and native REF root](flagship-shared.json), and preserves the [earlier frozen circuit artifacts](circuit-candidate.json). Historical budgets and test counts below describe those revisions.

## Shared-arithmetic rehearsal

The shared account and paid API evidence correspond to `29b5a74b043bb768dc942c1bf43bd3756b5f2151`. Release approval remains on hold.

`node protocol/rehearse-registration.mjs <local-anvil-port> shared` ran against a local X Layer fork pinned to block 77,698,498. The candidate deploys four primitive descriptors and one root descriptor. Its primary arithmetic remains exact uint32 micro-USDC. The four proof calls expose budget, reserve, approval threshold, and composite decisions. The root exposes both the consolidated allow bit and brake allow bit, with the brake's next state independently checked before storage. Recovery, brake reset and matured closure remain available during an evaluator outage.

| Operation | Fork measurement |
| --- | ---: |
| Mint 632 new NAND and one LATCH plus five tape-outs | 0.07112 OKB protocol value and 3,391,265 gas |
| Five descriptors | 9,455,760 gas |
| Fixed-term account | 4,593,448 gas |
| Human payment | 5,802,926 gas |
| Scoped agent payment | 5,757,039 gas |
| Out-of-policy agent denial | 5,717,957 gas |
| Missing-approval denial | 5,728,441 gas |
| Exact approved human payment | 5,773,984 gas |
| Demo token funding | 2 USDC plus 10 micro-USDC for the late deposit test |

Replayed 20 circuit vectors at their five receipt blocks. Settled exactly 0.60 USDC to the payee, returned 1.40 USDC after expiry and returned a subsequent 10 micro-USDC deposit to the recovered owner. Quorum recovery rotated the unavailable owner and approver. Fork-only evaluator code substitution caused an attestation failure while processor-independent brake reset remained available. The fork allocated IDs 35–39. Neither those IDs nor a bound root hash have been allocated for this release on mainnet. The template manifest SHA-256 is `4e0a54f020d5e2780591506abfdd0fd67dbb12c718e160542e3c08ad192b2c7e`.

Observed mainnet prices were 0.00010 OKB per transistor, 0.00066 OKB per mint and 0.00130 OKB per registration. Gas price was 20,000,001 wei and sampled oracle L1 and operator values were zero. These reads do not fix future fees. The measured 46,220,820 gas subtotal for registration, contracts and five decisions is approximately 0.00092442 OKB at that gas price. Reserve 0.005 OKB for gas and 0.02388 OKB for contingency within the 0.10 OKB settlement-only planning envelope. Existing C01 inventory stays reserved. Confirm fee caps across each transaction, authority-setup and exit costs, actual wallet behavior and publication fees before any spending proposal. A new paid DeWEB container is outside this envelope pending a verified quote and publication approval.

An additional rehearsal measured 248,808 gas for guardian setup, acceptance and exact approval, 392,702 gas for reset, revocation and guardian recovery, and 158,521 gas for closure and late recovery. The fork's separate token mint setup consumed 273,716 gas and is excluded from a deployer transaction plan.

A read-only X Layer `ContainerOpener.open` probe for an existing OrderGuard circuit returned `FeeTooLow(0, 80000000000000000)`. The current DomainBinding `monthlyFee()` was zero. Including a new DeWEB container would therefore add 0.08000 OKB before publication gas. A separate planning envelope of 0.185 OKB would allocate 0.100 OKB to the account release, 0.080 OKB to opening the container and 0.005 OKB to publication gas and headroom. DeWEB byte publication and TapeKit resolution still need a full rehearsal. Neither planning envelope is a verified expenditure ceiling or an authorization. [TapeKit and TapeSend specification](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-10.md)

The OrderGuard proxy embeds beacon `0xf70d1ed4f62CF3780157B0b421b7E2F45bD0991C`. The descriptor pins the factory runtime at construction, and pins the processor proxy, beacon, current implementation address `0x977f217887E085D298Cb3819cDAD5A0ee35F29B2` and implementation code at each evaluation. REF checks reach the installed child metadata and bytes. An unreviewed processor upgrade halts evaluation. The transistor beacon's observed implementation was `0x265bf10faB9ddEC0eE0A649C6B9DB845f1b9a06b`. Issuer freezes and experimental-contract risk remain.

### Agreement lifecycle and paid APIs

C11 remains in the source portfolio. It has 12 NAND and two LATCH, costing 0.00270 OKB before gas when purchases are pooled with the flagship. Its persistent activation and closure bits would duplicate existing state for this fixed-term agreement. Making the TapeOut lifecycle authoritative for closure would also add an outage dependency to the owner's disclosed matured exit. The preferred release keeps C11 out of the settlement path.

The agreement route uses the configured shared-account address, checks native USDC and reads the terms at one block. Signing stays gated by live mode. The recovery pane exposes guardian enrollment, proposals, exact proposal-ID votes and authority rotation. A payer can share an exact intent with the trusted approver, who can review, grant or revoke approval. Connected-wallet verification, agreement creation and voice/Pay integration remain incomplete.

The fresh-fork rehearsal also served an actual local HTTP resource. The buyer discovered a 0.20 USDC quote, rejected it with a 0.19 USDC ceiling, and used its accepted agent scope to settle the valid quote. The seller verified the four historical vectors and exact native USDC Transfer, granted access, accepted the same proof for a retry, and refused reuse against a different challenge. This uses `nweta-receipt` on X Layer with x402 v2 HTTP headers. It requires an authenticated buyer and a seller-side verifier. The local example uses one confirmation and an in-memory atomic store. Hosted use needs durable replay storage, resource authentication, a chosen finality policy and operator-executed validation. No external facilitator or standard EVM `exact` compatibility has been established. [Official x402 network and token support](https://github.com/x402-foundation/x402/blob/main/docs/core-concepts/network-and-token-support.mdx) · [Fusebox custom scheme](https://github.com/0xdopewilly/fusebox/blob/main/sdk/src/x402.ts)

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
