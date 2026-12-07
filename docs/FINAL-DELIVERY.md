# Nweta final delivery

**Final (2026-12-07).** Circuits 38–43 and the agreement account `0xa10E…41e2` are live on X Layer mainnet. A controlled real-money demonstration is complete: Claude Code accepted, paid 0.03 and bought a 0.01 x402 resource; the owner executed the approved 0.15 (approver signed through Privy), the over-cap refusal and the brake reset. 0.22 USDC paid, 3 refused, 32/32 replays match. The Proof laboratory is published on DeWEB (`43.2.272.tape`, until 2027-12-02) and served by TapeKit at https://43-2-272.tapekit.org/proof. All five npm packages are published. Seven public TapeSend notices of historical demonstration events were delivered on mainnet (0.000022725 OKB). Voice acceptance passed on iPhone. Public agreements are live since the 7 December 2026 activation; the hosted x402 seller is disabled; the demonstration agreement is revoked, not closed; TapeSend's hub implementation is trusted by owner decision. The authoritative table is [submission evidence](SUBMISSION-EVIDENCE.md). **Everything below the capability matrix is historical.**

## Capability matrix (public activation, 7 December 2026)

Evidence keys:
- **H** is `/health` on the production Worker.
- **J** is the [deployment journal](DEPLOYMENT-JOURNAL.md).
- **E** is [submission evidence](SUBMISSION-EVIDENCE.md).
- **T** is the automated tests.

| Capability | Classification | Evidence and prerequisite |
| --- | --- | --- |
| Create a shared agreement (deploy the reviewed bytecode with verified descriptors) | Live with prerequisites | `NEXT_PUBLIC_LIVE_ENABLED=true`. The three descriptors pass `verify()` on processor `0x57F3…a355` (J). Needs your own wallet on X Layer and OKB for gas. |
| Fund, pay as owner, exact human approval, agent acceptance, agent payment, revocation, closure after expiry, late-deposit recovery | Live with prerequisites | `/agreements`. Settlement is `configured` (H). Needs your own agreement and the role's own signature. The runtime and descriptor checks run before any write. |
| Policy enforcement (cap, budget, reserve, allowance, recipient, task, dates, duplicate, brake) | Live with prerequisites | Enforced by the account and circuit 43 on every payment. Executed on mainnet: 8 decisions, 32/32 replays (E). |
| Brake reset (`resetBrake` / `resetAgentBrake`) | Contract or CLI only | No web control. The owner calls it from a wallet or the CLI. Executed historically at `0x2354…3843`. |
| `/agents/accept` | Live (official account only) | Accepts only the official account. Agents of user-created agreements accept on `/agreements` or through the CLI. |
| Read-only circuit evaluation, scenario playground, Studio and Library simulation | Live and publicly available | `/demo`, `/circuits`, `/studio`, `/library`. The circuit calls are read-only `eth_call`s; Studio and the Library simulate locally. |
| Proof explorer and decision indexer | Live and publicly available | `/proof`. The indexer is `configured` (H). |
| Independent replay (`npx @nweta/cli verify`) | Live and publicly available | Five packages on npm at 0.1.0. 32/32 match (E). |
| Hosted read-only MCP and local signer (`@nweta/signer`) | Live with prerequisites | The signer needs the agent's own encrypted keystore. Nweta has no hosted signing. |
| Voice and typed payment instructions | Live and publicly available | Production iPhone acceptance (E). Voice is input only and never authorises a payment. |
| Workspace quick-pay (`/app/send`) | Demonstration only | Its live mode follows `capabilities.legacyVault`, which is false. It is labelled a practice preview. |
| Sign-in, profile, contacts, drafts | Live and publicly available | Privy and Supabase are `configured` (H). |
| FX display | Live and publicly available | `exchangeRates` is `configured` (H). Values are indicative; settlement is in USDC. |
| x402 purchase with redemption recovery | Previously executed and verified on mainnet | `0x280c…18c5`, recovered without paying again (J). |
| Hosted x402 seller | Disabled | `X402_ENABLED=false`. It is bound to the demonstration agreement, whose agent is revoked. |
| TapeSend notices | Previously executed and verified on mainnet | Seven notices, each digest verified on `/proof`. Automatic preparation is read-only. |
| Unattended TapeSend delivery | Not implemented | The hub requires the circuit holder as sender (J). |
| DeWEB / TapeKit Proof laboratory | Live and publicly available | https://43-2-272.tapekit.org/proof |
| Demonstration agreement `0xa10E…41e2` | Previously executed and verified on mainnet | Revoked, not closed. Not available for new spending. |
| Legacy vault, account abstraction, legacy transfer indexer, fork testing | Disabled | `legacyVault` and `accountAbstraction` are `disabled` (H). The fork and legacy flags are false. |
| Bank deposits, withdrawals, fiat ramps | Not implemented | Outside the MVP. |
| Independent security audit | Not implemented | None has been carried out. |


**Earlier.** The [independent optimization review](OPTIMIZATION-REVIEW.md) selected a 312-NAND exact 32-bit graph. Its settlement ceiling is 0.04340518125 OKB, against 0.07397570655 OKB for the 632-NAND flat release, which remains the fallback. The release freeze and Stage 1 approval gate are unchanged.

The verified consolidation and flagship rehearsal below are historical milestones. The [pre-mainnet release freeze](RELEASE-CANDIDATE.md) tracks current contract hardening, the corrected budget and release blockers.

The preferred shared-arithmetic account has now completed a local mainnet-fork settlement and recovery rehearsal. See the [optimized results](RELEASE-CANDIDATE.md#shared-arithmetic-rehearsal) and [engineering handover](HANDOVER.md) for the remaining product and release work.

The recovery checkpoint adds PostgreSQL-backed x402 replay protection, the browser agreement creator and funding flow, and the exact-byte OrderGuard audit. Browser-connected test wallets completed settlement, approval, revocation, guardian rotation and closure on a fresh local fork. See [deployment economics](DEPLOYMENT-ECONOMICS.md) for the 31-operation inventory and remaining fee gates.

Nweta provides shared programmable financial policy and agreement infrastructure for humans, agents and developers. Pay is the consumer application. Protocol, Agents, Agreements, Studio, Library, Proof and Developers share the same policy and evidence model.

| Area | Current evidence and remaining work |
| --- | --- |
| Consolidation | Staged the complete tree from `5b7ead1` on `main` before updating references and delivery notes. |
| Circuits | 24 primitives and four REF recipes in source. Mainnet registration, independent certificates and on-chain gas benchmarks for the flagship portfolio are pending. |
| Agreements and Agents | Fixed-term shared account and scoped delegation exist in Solidity. Unified onboarding and a permitted and denied real payment are pending. |
| Pay and Studio | Existing Pay flow and local policy laboratory remain available. Shared agreement and authoring interfaces need integration. |
| Library and Proof | Local catalog and pinned-block tooling exist. Judge-facing historical decision replay and live evidence are pending. |
| Developers | Local SDK, CLI and read-only MCP exist. Typed packaging, broader interoperability tests and publication are pending. |
| Ecosystem | DeWEB is published on mainnet and read back (container `0x2a9d…28E9`, `43.2.272.tape`). TapeKit serves it at `/proof` (historical note: unconfirmed at the time). Live x402 evidence is in the deployment journal. TapeSend, FabX and TapeCode are not live. |
| Deployment | C01 passed on a fork. Mainnet OrderGuard reports six NAND held by the deployer and its circuit counter remains 34 at the latest check. A mainnet C01 receipt has yet to be verified. Expanded registration and deployment need their own owner approval. |
| Security | Builder-controlled demonstration accounts only. Upgradeable processor dependencies and outage behavior require explicit review. Independent audit and customer custody remain outside the demonstration. |

The official deadline is December 7, 2026 at 23:59 UTC. The event requests a submission form with project access details and recommends a video under three minutes. [Official event rules](https://web3.okx.com/xlayer/build-x-series)

## Mainnet evidence

The approved C01 NAND mint succeeded at block `77691017`. Its receipt shows six NAND minted and 86,399 gas at 0.05 gwei, with zero L1 fee. Native value plus execution gas was 0.00126431995 OKB. C01 tape-out and protected settlement still require verified receipts. [Mint transaction](https://www.okx.com/web3/explorer/xlayer/tx/0x51dba331c3ea3e7cf7a66ab2d480acc370b3a28e34191e1cf9cac30b853531f4) · [Mainnet manifest](xlayer-mainnet.json)

## Compiler measurements

Generation against the pre-consolidation branch and the optimized builder counted 30,492 and 15,213 primitive gates respectively. The flagship C03 budget and C04 reserve dropped from 911 to 515 gates each, C06 quorum from 967 to 375, C12 allowance from 913 to 517 and C13 expiry from 836 to 420. C01 retains the exact approved six-gate bytes. These measurements are generator gate counts. Registration and execution gas for the optimized portfolio require chain-fork measurements.

The flagship needs seven primitive publications and one R02 publication. The compiler counts 2,367 top-level NAND gates and one LATCH across the eight publications. With six NAND already held, pooling the mint into one call per transistor type yields 0.24792 OKB in protocol payments at the observed OrderGuard rates, before gas. This corrects a prior estimate that omitted the LATCH purchase. Real child IDs determine the REF bytes.

## Contract review

An accepted agent can currently latch the shared brake by submitting an out-of-scope intent. The owner can reset it, but an accepted agent may repeat the denial until revoked. Any USDC balance above the supported uint32 input range also stops payment evaluation. The descriptor caps evaluator gas, while metadata verification and recursive descriptor traversal need separate resource bounds. Account settlement and closure now require exact debit and credit deltas. A regression test confirms that a token reporting success without moving funds rolls back the decision.

## Local verification

- Backend TypeScript and eight tests passed. Frontend TypeScript, two unit tests, production build and eight Playwright tests passed.
- The optimized catalog passed 31 protocol tests. A separate exhaustive four-bit arithmetic regression passed all 256 pairs. The original C01 checker passed all 16 cases.
- Foundry passed 19 tests, including the false-settlement regression.
- OrderGuard registration on the fork used 8,891,054 execution gas across two mints and eight tape-outs. The synthetic wallet paid 0.24852 OKB in protocol values before gas. Five native R02 input/state cases and three numeric cases matched the expected outputs. Fork IDs and receipts are local evidence.
- The end-to-end fork rehearsal deployed eight descriptors and the fixed-term account for 12,254,195 gas. It used X Layer's native USDC contract with fork-only mint funding, confirmed the delegated agent's acceptance, settled 0.10 USDC for the human and 0.20 USDC for the agent, and recorded a 0.60 USDC denial with the brake latched. Recipient balance increased by exactly 0.30 USDC. Execution used 6,918,302, 6,887,477 and 6,852,922 gas respectively. The first attempt reverted with the default gas estimate. The passing rehearsal used a 15,000,000 gas limit on Anvil.
- All 15 emitted circuit decisions replayed against TapeOut at their receipt blocks. The browser accepts a trusted account address and transaction hash for the same block-end replay. Exact intra-block implementation provenance and independent token-event reconciliation are separate checks.
- GitHub [application CI](https://github.com/ometere123/nweta-/actions/runs/47506735444) and [protocol CI](https://github.com/ometere123/nweta-/actions/runs/47506735454) passed on the consolidation commit. The standalone policy lab is linked from Pay’s landing page and its no-wallet budget simulation and invalid receipt input passed in desktop and mobile Playwright projects.
