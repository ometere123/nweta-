# Engineering handover

## Current checkpoint

### Proposal B complete (2026-12-06)

- All 13 transactions and 3 read-only checks passed. The full evidence is in the deployment journal.
- **Totals:** 0.22 USDC paid, 0.28 USDC retained. Fees were 0.000985741 OKB against a 0.0029902 OKB ceiling.
- **State:** the demonstration agreement is revoked, not closed. Public activation (7 December 2026): `LIVE_ENABLED` and `NEXT_PUBLIC_LIVE_ENABLED` are true for the reviewed shared-agreement architecture; x402, legacy vault, account abstraction and fork testing stay off. The signer is stopped.
- **Remaining, each needing separate approval:**
  - DeWEB: refresh its artifact and proposal.
  - The single voice transcription test, with the owner.
  - Final hackathon submission.
  - TapeSend stays inactive.


### Proposal A complete; indexer on Supabase Cron (2026-12-06)

- **Proposal A:** executed and verified (`complete: true`). The receipts are in the deployment journal.
  - Account `0xa10Ee1fDCB412e5e5B65C79644A1FAA248E741e2`, block 77819788.
  - Spent 0.000335829356791467 OKB. The deployer is at nonce 17 with 0.002259721410202069 OKB.
- **Indexer:** Supabase Cron job `nweta-decision-indexer` runs `*/5`. It calls `POST /internal/indexer/run`, authenticated with Vault `nweta_indexer_token`, which equals the Worker secret `INDEXER_RUN_TOKEN`.
  - Runs hold a lease and are idempotent.
  - Health is at `/v1/indexer/status`.
  - The checkpoint is advancing about 800 blocks per run until it catches up.
- **Still off:** settlement and x402.
- **Waiting on the owner:**
  - Proposal B approval.
  - Funding: agent 0.0010 OKB, approver 0.0001 OKB, owner 0.50 USDC. The owner needs no OKB.
  - npm publication of `@nweta/signer`.
  - DeWEB.
  - Final submission.

### Execution gate corrections (2026-12-06)

- **Proposal A command:** `powershell -File scripts/execute-stage-three.ps1 -Record docs/xlayer-stage-three-account.json`. The script now requires `-Record` and refuses the template. The script is a bound file, so the approval must name the commit that contains this change, not 34e5ce6.
- **Proposal A read-only mainnet preflight:** passed.
  - Record SHA-256 is `ed37de7e…9c91`, unchanged.
  - Deployer nonce latest and pending are both 10.
  - Balance is 0.002595550766993536 OKB.
  - Base fee is 0.02 gwei.
  - The first step's estimate is 1,918,016.
  - Remaining maximum is 0.0010074485 OKB.
  - Oracle fees, attestation, circuits and creation data were all checked by `preflight`.
- **Signer hardening:**
  - fee bounds from the oracle (fail closed), and receipt cost that includes L1 and operator fees;
  - a type and priority-fee check on the signed transaction;
  - canonical-receipt checks;
  - a hash-chained journal;
  - exclusive session files with a verified ACL;
  - separate agent and operator tokens;
  - verified reconciliation on restart;
  - durable x402 with `resume`;
  - safe stop while busy.
- **Proposal B exact record:** `docs/proposal-b-plan.json`. Duplicate evidence is corrected: a read-only repeat simulation, with the session limit shown separately.

### Final proposals, restricted signer and agent connection (2026-12-06)

- **Participants are final** (checked read-only):
  - Agent `0x3266…79E8`.
  - Approver (Privy, level-2 check passed) `0xDd23…e641`.
  - Payout `0xFd69…9D09`.
  - Deployer nonce still 10.
- **Proposal A:** `docs/xlayer-stage-three-account.json` (SHA-256 `ed37de7e…9c91`).
  - Account `0xa10Ee1fDCB412e5e5B65C79644A1FAA248E741e2`. Terms hash `0x801c7ab0…901c`.
  - Window 2026-12-06 16:00 to 2026-12-20 16:00 UTC. Regenerate if Stage 3 has not run by 2026-12-16.
  - Ceiling 0.0010074485 OKB. Fork-executed and verified complete.
- **Proposal B and funding:** [FINAL-PROPOSALS.md](FINAL-PROPOSALS.md).
  - Fresh fork rehearsal with the real addresses passed 21/21 (paid 0.22, remaining 0.28).
  - Funding: owner +0.0010 OKB and 0.50 USDC; agent 0.0010 OKB; approver 0.0001 OKB; payout none.
- **`@nweta/signer` 0.1.0** (new package, unpublished, awaiting approval):
  - An operator-unlocked, bounded local session that signs only acceptance, agreement payments to the fixed payout, operator revocation and the exact x402 attribution.
  - Fork acceptance 38/38. Clean install passed. Claude Code Connected.
- **Website:** `/agents/connect` adds the dedicated signer, live readiness and gas plan, the session command, configs for six clients (copy and download) and decision verification. It states plainly that `@nweta/signer` is not yet on npm.
- **Not done:**
  - A model-driven Claude Code run, which needs `claude auth login`.
  - OpenAI and LangGraph runs with a real model, which need a metered key and approval.
  - Claude Desktop and Cursor client runs, which aren't installed here.
  - All mainnet execution.

### Release published and production deployed (2026-12-06)

- **Production:**
  - The Worker `nweta-api` is at version e9ce24ea-296c-48ad-bc92-dd80338a22e7.
  - Vercel `nweta` was deployed from the repo root, which is linked to the `nweta` project.
  - `/health` reports `configValid: true` with no problems. Auth, database, transcription, exchange rates and read-only mainnet show as configured; the agreement account as awaiting deployment; settlement, x402, the indexer, the legacy vault and account abstraction as disabled.
  - Checked on the live site: rate limiting (429 after the limit), circuit 39 evaluated on mainnet at block 77802668, the signed-out header with `?next=`, the account-menu bundle and the mobile layout.
  - Still to check: the signed-in header, account menu and wallet panel need the owner signed in. The one approved transcription test needs a signed-in session too, because `/v1/voice/transcribe` requires auth.
- **npm:** all four packages are published at 0.1.0. Registry SHA-1 and SHA-512 match the reviewed archives. Links and the advisory analysis are in [NPM-RELEASE.md](NPM-RELEASE.md).
- **Signing check:** the target is now the signer's own code-free address. The check verifies type, value, gas fields, nonce, calldata and signer. The three Privy check levels (ownership, sign-only, real d8 approval) and the agent-wallet commands are in [MAINNET-ACTIVATION.md](MAINNET-ACTIVATION.md).
- **x402 buyer token:** use `scripts/x402-buyer-token.ps1` (`create` / `run`). It refuses to overwrite an existing token. The token goes to a file only the current user can read, and is passed to one process, not the user environment. It has not been run; it belongs to x402 activation.
- **DeWEB:** the artifact was rebuilt (34,414 bytes, 2 chunks, sha256 `0x7a91a516…99027`), with the processor prefilled, circuits 38–43 listed and links to main and npm. The measured 3-chunk ceiling of 0.08051762075 OKB is an upper bound. Re-quote fees before execution. Nothing is published or funded, and TapeSend stays gated.

### Final release gate: wallets, packages, indexer wiring (2026-12-06)

- **Agent wallet security:** `protocol/wallet.mjs` now bounds keystore KDF parameters and rejects malformed or corrupted keystores (5/5 tests). Foundry interop was verified in both directions: a CLI keystore opens with `cast`, and a `cast wallet new` keystore opens with `decryptKeystore`; both give the same address. The wrong passphrase is refused. This is internal testing, not an audit.
- **Browser fork test:** `agreement-fork.spec.ts` passed in full on a fresh d8 fixture: create, deposit, accept, agent pay, approval, approved pay, revoke, guardian recovery and close (1.5 min). `SignerPicker` now detects late-injected wallets.
- **Single auth root:** one `AuthRoot` (Privy) in `app/layout.tsx` serves every page. The header shows Sign in / Get started, or Open Nweta plus an account menu (Profile, Wallets, Preferences, Sign out), with a neutral loading state. Signed-in visits to `/login` go to `?next=` or `/app`; `/signup` goes to `/app`, or to onboarding when no profile exists yet.
- **Wallet panel:** each wallet shows type, full address, copy, network, OKB and USDC balances and an explorer link, plus **Check approval signing**. That check signs `approve(Intent, actor)` with an unreachable nonce, verifies the signed bytes locally and never broadcasts. The owner still has to run it with Privy ([MAINNET-ACTIVATION.md](MAINNET-ACTIVATION.md)).
- **Decision indexer wiring:**
  - The cron now runs `runDecisionIndexer` (d8). The legacy transfer indexer runs only with `LEGACY_TRANSFER_INDEXER=true`.
  - Migration `0008_decision_checkpoints.sql` was applied to production. 0006's `indexer_checkpoints` collided with the legacy table, so d8 commits would have failed. The functions were exercised on chain 31337 (idempotent commit, rollback) and the test rows were removed.
  - Indexing uses 100-block ranges, 8 per run, starting at the verified deployment block.
- **Config preflight:** `backend/src/config.ts` provides the D8 manifest and `validateConfig`/`readiness`. `/health` reports each capability's status and validation problems. `/v1/network/status` reports d8. The x402 seller fails closed, and `LIVE_ENABLED` no longer opens the legacy bundler route.
- **Environment:** see [ENVIRONMENT.md](ENVIRONMENT.md).
  - Wrangler production vars are populated.
  - Vercel now has `NEXT_PUBLIC_LEGACY_VAULT=false` and `NEXT_PUBLIC_ENABLE_FORK_TESTING=false`.
  - Read-only mainnet checks pass: chain 196, USDC with 6 decimals, processor code, finalized and historical reads, deployer nonce 10.
- **Packages:** `packages/` holds `@nweta/policy-sdk`, `@nweta/cli` (`nweta`), `@nweta/mcp` (`nweta-mcp`) and `@nweta/tools`, at 0.1.0, built by `scripts/build-packages.mjs`.
  - The clean-install acceptance test from tarballs passed in full.
  - Claude Code's `claude mcp list` reports Connected for both the local and hosted servers.
  - They are **not published**. The manifest and hashes are in [NPM-RELEASE.md](NPM-RELEASE.md).
- **New modules:** `protocol/intent.mjs` (unsigned exact payments, encoding byte-identical to viem) and `protocol/registered.mjs` (circuits 38–43 pinned by netlist hash). CLI: `pay-tx`, `verify`, `circuits`. MCP: 8 tools.
- **Waiting on the owner:**
  1. npm publication approval.
  2. The three public addresses.
  3. The Privy approval-signing check.
  4. Then Proposals A and B with a fresh fork rehearsal and the final funding table.

### Final-completion pass, part 2 (2026-12-06)

- **Full demo fork rehearsal:** `protocol/rehearse-demo.mjs` ran on a fresh fork at block 77,785,365 (21 transactions, all postconditions asserted).
  - Deploys the frozen descriptors and account from nonce 10, funds 0.50 USDC, has the agent accept, then runs the 0.02/0.03/0.01 x402 payments under the **same taskScope**, then the repeat, the approval-needed refusal, the exact approval and the 0.15 payment, the over-cap refusal with brake latch, the refusal while latched, resetBrake, the 0.01 post-reset payment, and revoke. A revoked agent's `execute` reverts (eth_call).
  - Exactly **0.22 USDC** was paid and 0.28 remains.
  - Gas per role is recorded in [WALLET-ALLOCATION.md](WALLET-ALLOCATION.md). The owner's worst case (0.00325 OKB) exceeds the deployer balance (0.0026), so the plan asks for a 0.001 OKB top-up. Each `execute` uses about 6.1M gas.
- **Independent replay:** all 9 fork root decisions were replayed on **mainnet circuit 43** through the public API and matched exactly ([fork-demo-mainnet-replay.json](fork-demo-mainnet-replay.json)).
- **Proof indexer:** `backend/src/decisions.ts` decodes the account's real events. It checks deployment provenance, keeps finality, ≤100-block ranges, checkpoints and reorg rollback, and dedupes on tx:logIndex. Its tests run on the rehearsal's real logs (7 tests). Storage is migration `0006_decision_index.sql`, with atomic commit and rollback functions. `GET /v1/proof/decisions` returns an honest empty state until an official account is recorded in `OFFICIAL_ACCOUNTS`. `/proof` has search and shows the fork replay, labelled as fork evidence.
- **Library:** 28 static detail pages at `/library/[id]`. They run on the vendored engine (`protocol/build-library.mjs`) and offer simulation, full truth tables for ≤4 inputs, netlist SHA-256, provenance, comparison with alternatives, and configuration and netlist export. C07 and C08 can also be checked live against circuits 38 and 39 (byte-identical netlists).
- **Frameworks:** `examples/frameworks` has the OpenAI Agents SDK 0.23.1 (with `ScriptedPolicyModel`), LangGraph 1.7.7 and the official MCP client 1.32.2. 4/4 deterministic framework integration tests pass against the hosted MCP.
- **MCP interoperability:** the official MCP Inspector CLI 2.18.0 ran tools/list and tools/call successfully. A client burst received HTTP 429 from the MCP limiter.
- **Landing:** three entry points in the hero, an agent section with real example output, and a developer section with the code-drawn root diagram (eight REFs).
- **Hosted tests:** Playwright modules spec on production: 43 passed, 1 skipped. Backend 29/29.

### Final-completion pass, part 1 (2026-12-06)

- **Read-only checks:** the deployer nonce is still 10, its balance is 0.002595550766993536 OKB and it holds 0 USDC. Production `/health` still reports authentication, database, transcription, settlement and x402 as false. Owner Supabase and Privy configuration has not reached production.
- **Local secret files:** `backend/.dev.vars` and `frontend/.env.local` exist. Per owner policy their contents were not read, and production does not inherit them.
- **Hosted MCP:** live at `POST https://nweta-api.delealufejoel.workers.dev/mcp` (Streamable HTTP, stateless, read-only, rate limited). It has six tools, including mainnet evaluation and `check_payment_intent`, which mirrors `NwetaPolicyAccount.execute`. Verified with real JSON-RPC calls: circuit 39 at block 77,784,086 returned output 0x00 with next state 0x01. Tests are in `backend/test/mcp.test.ts`; the backend passes 22/22.
- **Agent example:** `examples/agent-guarded-payment.mjs` is a headless agent with no keys. It passed against production with 1 paid and 2 refused intents.
- **SDK (historical, superseded):** the unscoped `nweta-policy-sdk` plan was replaced by the four `@nweta/*` packages; see [NPM-RELEASE.md](NPM-RELEASE.md).
- **Wallet allocation and minimal budget:** [WALLET-ALLOCATION.md](WALLET-ALLOCATION.md), derived from the constructor and guardian rules. It needs three new addresses (approver via Privy, agent signer, payout recipient), 0.50 USDC, and 0.001 OKB each for the agent and approver. The recovery lifecycle runs on a fork only.
- **Imagery:** there is no authorized generator here, so [IMAGE-BRIEF.md](IMAGE-BRIEF.md) holds the brief. The Unsplash images and their credits remain.
- **Still open:** Library detail pages; the Proof indexer, which needs Stage 3 contracts to index; Privy and Supabase verification (owner); OpenAI Agents and LangGraph examples (need a metered model key); Stage 3 calldata with real roles; landing rebalancing once the originals exist; DeWEB (last).

### Hosting and public delivery (2026-12-06)

- The frontend is live at https://nweta.vercel.app and the API at https://nweta-api.delealufejoel.workers.dev, both on free plans with settlement disabled. See [HOSTING.md](HOSTING.md).
- `/circuits` evaluates circuits 38–43 read-only on mainnet. Hosted Playwright: 17 passed, 3 skipped.
- Supabase, Privy and OpenAI still need the owner actions listed in HOSTING.md.
- Stage 3 checklist and DeWEB cost (0.08051817225 OKB maximum): [STAGE-THREE-CHECKLIST.md](STAGE-THREE-CHECKLIST.md). Submission materials: [submission/](submission/README.md).
- The deployer nonce is still 10. Neither Stage 3 nor DeWEB is approved.

### Stage 2 executed on mainnet (2026-12-06)

All six d8 circuits are registered and owned by the deployer: C07 38, C08 39, sum block 40, wrapper 41, comparator 42 and root 43.
- **Spend:** Stage 2 cost 0.035607367862368393 OKB (ceiling 0.03570501705), leaving 0.002595550766993536 OKB with 6 NAND and 0 LATCH.
- **Verification:** see [stage-two-verification.json](stage-two-verification.json), the [journal](DEPLOYMENT-JOURNAL.md) and the [manifest](xlayer-mainnet.json).
- **Interruption:** a public RPC timeout stopped the run after nonce 7. Reconciliation confirmed nothing was pending, and the rerun resumed at nonce 8. For future runs, set `NWETA_RPC_TIMEOUT_MS=180000`.
- **Judge page:** `/judge` lists all six circuits, tied by unit test to both verifier outputs.
- **Next:** the Stage 3 proposal (`node protocol/prepare-stage-three.mjs <port> <block>`). Six descriptors are exact at CREATE-predicted addresses from nonce 10. The account row needs owner-supplied agent, approver, payout and terms. Stage 3 is not approved.

### Stage 1 executed on mainnet (2026-12-06)

The owner signed the four approved Stage 1 transactions. C07 is circuit **38** and C08 is circuit **39**, both owned by the deployer. The mainnet verifier confirmed exact bytes, dimensions and all 12 vectors. Inventory is 6 NAND and 0 LATCH. Spend was 0.005532761420638071 OKB of the 0.00555993820 ceiling, leaving 0.008202918629361929 OKB. See the [journal](DEPLOYMENT-JOURNAL.md), [verification output](stage-one-verification.json) and [manifest](xlayer-mainnet.json). The executor's hash parser was fixed after nonce 1, and the run resumed with `-StartAt 2` with no resubmission. The d8 Stage 2 fork rehearsal passed at block 77,747,963. The proposal is in [xlayer-stage-two.json](xlayer-stage-two.json): maximum 0.03570501705 OKB, shortfall 0.027502098420638071 OKB. Its circuit IDs 40–43 are predicted and receipt-guarded. Stage 3 economics bring the remaining maximum to 0.03671246555 OKB. The hardened `scripts/execute-stage-two.ps1` refuses to sign until an approved commit is set. The Stage 2 final safety review is done.
- **Executor:** the Node executor and reconciler `protocol/stage-two.mjs` is bound to `docs/stage-two-approval.json`.
- **Verifier:** `protocol/verify-stage-two.mjs`.
- **Fault-injection suite:** `protocol/test-stage-two-fork.mjs` passed 6/6.
- **Funding:** the owner funded 0.030 OKB, and the balance is 0.038202918629361929 OKB, enough for Stage 2 and Stage 3.
- **Next:** the owner approves an exact commit, then a commit adds the approval file and the owner runs `scripts/execute-stage-two.ps1`. Re-run `prepare-stage-two.mjs` if any registration occurs on the processor before approval.

### d8 accepted and frozen

The owner accepted d8 as the release architecture, and circuit optimization is closed. [release-freeze.json](release-freeze.json) pins the templates, netlist hashes, descriptor and account bytecode and dependency files, and CI diffs it. The [targeted security review](SECURITY-REVIEW-D8.md) fixed one release-blocking defect: the descriptor deploy script accepted only five REF children. Stage 1 was refreshed read-only at block 77,737,789 on a fresh fork. Its four unsigned transactions are byte-identical, and its maximum remains **0.00555993820 OKB**, leaving at least **0.00817574185 OKB**. It is still **unapproved**. Next: after owner approval and verified Stage 1 receipts, rehearse d8 Stage 2 from the real C07 and C08 IDs. Product delivery items are listed in the release candidate's remaining gates.

### Independent optimization review

The [optimization review](OPTIMIZATION-REVIEW.md) selects the **312-NAND d8 candidate** as the release candidate, pending CI and owner approval. It uses the flat 157-NAND comparator and a modular sum-limit built from one 8-bit block, which the root invokes directly four times. Its fork settlement ceiling is **0.04340518125 OKB**, against 0.07397570655 OKB for the accepted flat release. It passed full-domain BDD and root-equivalence tests, Forge (30), protocol tests (44), the 33-row d8 inventory rehearsal (x402, recovery, closure, late deposit, 20 replays), and the connected-wallet browser spec. Its root step peaked at 2,595,231 gas over 804 samples, 13.5% below the 3M evaluator cap. No resource bound was raised.

Contract changes: descriptors verify a repeated child once per call, and `runPreverified` lets shared accounts verify the root closure once per decision instead of once per run. That saves 7.3% on flat payments. The account accepts exactly two pinned shared graphs, flat (444/157/790) and d8 (469/157/813 with 116-gate blocks), so flat remains the fallback. `frontend/lib/shared-account-bytecode.json` was regenerated. `docs/modular-shared.json` pins the d8 template.

Stage 1 is unchanged and unapproved. For d8, Stage 2 would mint 297 NAND and register four circuits (0.03556 OKB protocol value). It must be re-rehearsed from actual Stage 1 IDs. Both GitHub workflows passed on `fc45d7d`. Rejected candidates and their measured reasons are in the review.

### Bounded hierarchical REF investigation

The accepted 632-NAND account remains selected and the unapproved Stage 1 plan at `44d4b17` remains intact. All three hierarchical profiles passed full-domain arithmetic and carry-order mutation checks. The 8-bit and 4-bit candidates failed the existing evaluator gate. The 16-bit candidate passed sampled accounting and receipt replay in a benchmark-only fork account, but requires stronger gas and end-to-end release evidence. No security bounds or release artifacts were changed. See [hierarchical REF benchmark](HIERARCHICAL-REF.md) for the native measurements and decision.

### Controlled Stage 1 preparation

The C07/C08 proposal is ready for owner review. Mainnet block 77,726,791 confirmed the deployer balance and reserved inventory. The isolated fork passed all four operations and all 12 circuit vectors. The maximum is **0.00555993820 OKB** and Stage 1 needs no top-up. No stage is approved or submitted. Use the [deployment journal](DEPLOYMENT-JOURNAL.md) and [unsigned transaction payloads](xlayer-stage-one.json). The raw next circuit counter must never be used as a confirmed registration ID.

### Final sprint

- The final-sprint implementation is `39e60b23c3fb643825ae2190199151f76e2623aa`, based on the accepted and CI-green `0a9fd3021843d3a2583d7e67437d94e4c5b92119` browser and settlement fork checkpoint. The mainnet freeze is still active.
- Hosted x402 now has a scoped actor signature over the exact receipt and challenge, plus a separate redemption window to accommodate finalized-block latency. Apply 0004 after 0003. Local PostgreSQL 18 replay checks, hosted request tests and EIP-191 signature tests passed. Hosted configuration and cutover are pending.
- Two independent RPCs confirmed that the live TapeSend hub differs from the published implementation. Run `node protocol/check-ecosystem.mjs` to reproduce. SiteRegistry and DomainBinding matched. The TapeSend path stays gated, and its budget is unset.
- Start the no-wallet judge path at `/judge`. It links the eight module surfaces and differentiates demo, simulation and fork evidence. Desktop and mobile Playwright checks and screenshots passed. A public deployment is still pending.
- Resume with physical microphone and wallet-extension verification, authentic TapeSend implementation provenance, public TapeKit resolution, production x402 validation and actual submission media. The measured settlement and DeWEB ceilings remain in [deployment economics](DEPLOYMENT-ECONOMICS.md).

### Interruption recovery

Local and remote main matched `7e5b9b050e4e2dbee734267b230e5cf141ccfc72` at recovery. Both GitHub workflows passed on that revision. All subsequent implementation survived in the working tree. The pre-existing untracked registration helper remains untouched.

- The hosted-compatible x402 seller, Supabase migration and replay-store tests survived. PostgreSQL 18 on localhost exercised concurrent requests, permissions and replay. Hosted activation remains off and requires migration and service configuration.
- The browser agreement creator, funding and closure, typed and browser speech input, and connected-wallet fork test survived. A fresh local fork on a second upstream passed the full Chromium flow using an injected EIP-1193 test wallet, including account creation, funding, agent consent, paid agent and human intents, exact approval, revocation, guardian rotation and closure. Actual microphone transcription and third-party wallet extensions still need verification. Default Playwright passed 11 tests and skipped three fixture-specific or duplicate captures.
- Forge passed 27 tests, including 256 runs of the new state-machine model. The accepted production contract and circuit sources remain unchanged.
- The exact-byte OrderGuard audit completed at pinned block 77,702,281. It checked 34 circuits and found no exact match for any of the four flagship primitives. Other processors are outside the current descriptor's attestation. A separate fresh fork completed all 31 settlement inventory operations, with all 20 receipt vectors reproduced. The fork-derived maximum is 0.07397570655 OKB before contingency and optional publication. See [deployment economics](DEPLOYMENT-ECONOMICS.md).
- For a browser repeat, start localhost Anvil at the pinned block and run `node protocol/rehearse-registration.mjs <port> browser`. Use the resulting fixture URL for `NWETA_BROWSER_FORK_RPC` and `NEXT_PUBLIC_XLAYER_RPC_URL`, configure the three descriptor addresses from its output and set `NEXT_PUBLIC_LIVE_ENABLED=true` only for the local dev process. Run the desktop `agreement-fork.spec.ts` test. Recreate the local fixture after a completed run because the suite advances fork time.
- The next recovery milestone ran `node protocol/rehearse-deweb.mjs 8573 40` on the local fixture. It verified one owned flagship container, fork-domain activation and byte-identical DeWEB read-back. The snapshot was restored. The combined settlement and publication transaction limits were 0.15449332730 OKB before contingency and TapeSend. Public resolution and messaging remain open.

The shared-arithmetic account and paid API rehearsal were committed on main at `29b5a74b043bb768dc942c1bf43bd3756b5f2151`. Both workflows passed on that revision. Main commit `7b2a2558ac82172d0399bfb46605b0b1c300a20e` added agreement recovery controls and searchable native REF simulation. The pre-optimization release artifacts remain reproducible. The existing untracked local registration helper is outside this checkpoint.

- Implemented the 444-NAND exact sum-limit primitive, 157-NAND comparator, and 790-flattened-gate REF root with two output bits. The hardened account uses shared input bindings and records four replayable vectors per transaction. Recovery and closure continue to operate independently of the processor.
- Added OrderGuard proxy, beacon and implementation code-hash checks, factory provenance, same-processor REF checks, proof reader support, a gated agreement route and an unsigned artifact manifest.
- The localhost fork at block 77,698,498 passed registration, descriptor and account deployment, consent, protected human and agent settlement, approval-dependent settlement, denial, brake isolation, simulated implementation outage, revocation, lost-owner recovery, approver rotation, closure and late-deposit sweep. Twenty vectors replayed at payment receipt blocks. The release report records gas and limitations.
- `forge test -vv` passed 26 tests, including 256 shared-account fuzz cases and mutation checks for both root output bits and the next-state bit. `node --test protocol/*.test.mjs` passed 35. All 16 C01 vectors passed. Backend typecheck and eight tests passed. The arithmetic BDD verification remains in `node protocol/benchmark-widths.mjs`.
- A second local fork server completed the sequence with an actual HTTP seller using the custom `nweta-receipt` scheme and the same protected 0.20 USDC agent payment. Quote ceiling, same-purchase retry and cross-challenge replay rejection passed. Interfaces are exported from `protocol/x402.mjs`. MCP can inspect the operator-configured price only. Hosted seller auth, durable atomic storage, standard-facilitator interoperability and live publication remain release gates.

## Historical resume notes

The recovery and final-sprint checkpoints above supersede earlier incomplete browser, replay-store and economics notes. Use [release gates](RELEASE-CANDIDATE.md) for current status.

No mainnet spending, signing or publication is approved. The original C01 bytes and six reserved NAND are unchanged. Keep the release on hold and use only PAPITO for Git authorship.

## Supabase activation (2026-12-06)

- Project `nweta` (ref mohyapmqyavevcvugnmz, eu-west-1), linked with Supabase CLI 3.5.0; matches the Worker's configured SUPABASE_URL.
- Remote history was empty. A dry run, then `supabase db push --remote`, applied 0001-0006 in order.
- The new project grants nothing to `service_role` by default, so every Worker query returned 503. Forward migration `0007_service_role_grants.sql` grants explicit DML on the public tables to `service_role` (x402_purchases keeps its 0003 grants) and execute on the three security-definer functions. Applied after a dry run. Remote history now 0001-0007; no reset, no repair.
- Verified read-only: 25 public tables, all with RLS enabled and 0 policies (deny-by-default by design). anon/authenticated have no table privileges (0 of 25 exposed); service_role has DML on 25 of 25. 51 indexes, 109 constraints. `rls_auto_enable` is Supabase's platform function, not ours.
- `backend/scripts/isolation-test.mjs` runs the real Worker code locally against the production database. It uses a throwaway ES256 key generated in-process to authenticate two synthetic subjects: **17/17 pass**. Covered: profile, contact and draft persistence, cross-user reads, overwrites and deletes refused, Proof storage reachable, cleanup. The leftover test profile row was deleted afterwards; all user tables are back to 0 rows.
- Production health reports `database:true`; protected routes return 401 without a session.
- Not yet evidenced: a live Privy browser login against production (needs the owner to sign in) and real x402 receipt rows (x402 stays disabled).
- Live Privy check (2026-12-06): the first real sign-in returned "Invalid session" because the Worker's PRIVY_VERIFICATION_KEY secret held a truncated PEM (the multi-line key had been cut off when copied). I re-uploaded it as a complete, validated P-256 key over stdin, without printing it. After that the owner signed in on https://nweta.vercel.app and saved onboarding preferences. The UI showed "Saved to your account", and production Supabase holds one `did:privy:` profile row (NGN, en, large text, audio) written 12:22 UTC. That is live authenticated persistence end to end.

## Closeout pass (2026-12-06, continued)

- Onboarding loop fixed: the last onboarding step now finishes into `/app`, and the signed-in screen offers "Open Nweta" first and "Change preferences" second (it previously sent users back to "Set your preferences").
- Hosted x402 against production storage: `protocol/verify-x402-storage.mjs` runs the hosted seller against the real Supabase `x402_purchases` table and `bind_x402_purchase`, with a deterministic chain fixture (no payment, no broadcast). **12/12 pass**: 401 and 404 scope, real HTTP 402 discovery with the quote stored, excessive-price and out-of-scope refusal, missing or forged EIP-191 attribution refused, unfinalized and underpaid refused, concurrent and repeat redemption idempotent, and cross-challenge reuse of one payment refused. The database showed 4 challenges issued and exactly 1 bound. The test rows were then deleted.
- Stage 3 tooling, modelled on Stage 2: `protocol/stage-three.mjs` (reconcile, preflight, execute, verify, account), `scripts/execute-stage-three.ps1`, `protocol/test-stage-three-fork.mjs`. Mainnet execution requires `docs/stage-three-approval.json` binding the commit, files and record hash. The account row stays a refused template until `account` regenerates it from owner-supplied agent, approver, payout and terms.
- Fork test, isolated Anvil fork with an impersonated deployer and test-only roles: **8/8 pass**. A dropped response after broadcast was recovered by nonce. Six descriptors landed at their CREATE-predicted addresses and pass `verify()`. The template row was refused, then regenerated. The account was deployed with its roles, terms and d8 binding read back. The verifier confirmed all 7 rows within their maxima. Keystore signing on a fork is refused. Fork total cost was 0.000117008892 OKB, against a record maximum of 0.0010074485 OKB. Mainnet deployer nonce remains 10.
- Database choice: Supabase PostgreSQL (mandated; no D1). The design relies on RLS, security-definer functions and role separation.
- Still pending the owner: agent, approver and payout addresses (to generate the exact account row and the financial-demonstration proposal), explicit Stage 3 approval, and the docs and DeWEB refresh.

## 2026-12-07 — Final evidence and DeWEB proposal

- Updated the judge page, the DeWEB artifact (with the mainnet record), SUBMISSION-EVIDENCE and the HACKATHON-SUBMISSION video plan.
- Added the DeWEB proposal to FINAL-PROPOSALS (unsigned; 0.0786 OKB of additional funding needed).
- Settlement and x402 are off. TapeSend is gated. The entry is not submitted.
- The voice transcription test is pending the owner's run on `/app/voice`.
- Next: owner approval of the DeWEB proposal, and then a reviewed DeWEB executor.

## 2026-12-07 — Voice fix and DeWEB executor

**Voice**
- Production cause, most likely: iPhone Chrome (WebKit) records MP4/AAC, and the app uploaded it as `speech.webm`.
- Fixed in `backend/src/voice.ts`, `frontend/components/experience/recording.ts` and `Voice.tsx`, and deployed (Worker `20f6abae`).
- The next metered test, with the owner's approval, will report a sanitized category and request ID.

**DeWEB**
- Executor `protocol/deweb-exec.mjs`, fork rehearsal 24/24 (`docs/deweb-exec-rehearsal.json`).
- Awaiting the owner's final approval record and funding.
- Open decision: the reviewed artifact contains three U+FFFD characters (selector labels).

## 2026-12-07 — Interpretation fix; revised DeWEB proposal

- **Interpretation:** `/v1/voice/interpret` called the AI with no key schema and parsed its answer strictly, so the route returned 503. The client then fell back to a parser that only read digits. The new shared parser is `frontend/lib/payment-intent.ts`, also used by the API. Deployed: Worker `fe3ad98c`, Vercel production.
- **DeWEB:** the revised candidate is commit `06909a3` (artifact `0x844c…fb87`, 12-month binding). The executor rehearsal passed 24/24. It awaits the owner's approval record and funding.

## 2026-12-07 final closeout
The closeout corrections, judge evidence, final submission pack ([HACKATHON-SUBMISSION.md](HACKATHON-SUBMISSION.md)) and the TapeSend provenance finding are complete. No transactions were made. Settlement and x402 stay off; TapeSend stays gated. The owner records the video and submits.
TapeSend: seven owner-approved public notices delivered on mainnet and verified (see docs/TAPESEND.md). This was the final approved expenditure. Automatic delivery is evaluated only.
