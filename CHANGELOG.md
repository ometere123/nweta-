# Changelog
- **2026-12-07:** Spoken payment instructions now use one shared deterministic parser in the browser and the API. The API checks any AI reading against the original text, and interpretation no longer fails into an error. The DeWEB artifact's replacement characters are corrected, the name is bound for 12 months, and the proposal is regenerated within the approved ceiling.
- **2026-12-07:** Fixed recorded voice transcription. The recorder's format is now negotiated (WebM/Opus or MP4/AAC), the real MIME type and extension are kept, and containers are checked against their bytes. Transcription has its own 5 MB limit and rate limit, sanitized error categories with request IDs, and explicit-currency clarification. Added the DeWEB executor and its fork rehearsal (24/24).
- **2026-12-07:** Corrected the judge page and the DeWEB artifact with the mainnet record. Added the DeWEB publication proposal (unsigned and unfunded), the submission evidence pack and the video recording plan.

## 2026-12-06 — Proposal B on mainnet

- **The controlled demonstration ran in full:**
  - the owner funded the agreement;
  - the agent, driven by Claude Code, accepted it, paid 0.03 and bought one x402 resource, redeemed after finality;
  - the session refused requests outside its limits;
  - on chain, a payment without approval was refused, the approver approved one exact payment through Privy, and it was then paid;
  - an over-cap payment latched the brake, a payment was refused while latched, the brake was reset and a payment followed;
  - the agent revoked its authority.
- **Results:** 0.22 USDC paid, 0.28 retained. All 8 decisions replay correctly.
- **Shutdown:** spending capabilities are switched off again.
- **Fix:** the hosted x402 storage fetch now works on Workers (`redirect: 'manual'`).
- **Release:** `@nweta/signer@0.1.0` is published and its integrity verified.

## 2026-12-06 — Proposal A on mainnet; Supabase Cron indexer

- **Proposal A:** all 7 transactions are confirmed. The NwetaPolicyAccount is at `0xa10E…41e2`, block 77819788. Gas spent: 0.000335829356791467 OKB.
- **Official account:** recorded on the backend and frontend. `/agents/accept` and the proof page show it. The proof page states that no mainnet decision event exists yet.
- **Decision indexer:** scheduled by Supabase Cron (pg_cron and pg_net) through a token-authenticated, leased `POST /internal/indexer/run`.
  - Run state is sanitized and public at `GET /v1/indexer/status`.
  - The Worker cron was removed from production.
- **Funding update:** the owner now needs 0 OKB and 0.50 USDC. The total to fund is 0.0011 OKB and 0.50 USDC.

## 2026-12-06 — execution gate corrections

- The Stage 3 script now requires an explicit `-Record` and refuses the template. The docs name `docs/xlayer-stage-three-account.json`.
- `@nweta/signer` (unpublished):
  - The fee ceiling includes the oracle L1 and operator fee bounds, and the signer refuses when they cannot be read.
  - Receipt cost includes every fee component. The signed transaction's type and priority fee are verified.
  - Receipts are checked against a canonical block.
  - The journal is hash-chained.
  - Session files are created exclusively and their ACL is verified.
  - Operator-only routes (`stop`, `revoke`, `reconcile`) use their own token.
  - Restarts reconcile from chain state.
  - x402 purchases are durable, with `resume` and an MCP `resume_x402_purchase` tool. They are fork-tested at six interruption points with no second payment.
  - Stopping while busy lets the request in progress finish first.
- Added `docs/proposal-b-plan.json`, the exact Proposal B execution record. The duplicate evidence is now a read-only repeat simulation, with the session limit shown separately.

## 2026-12-06 — final proposals and restricted signer

- Added `@nweta/signer` (unpublished), a restricted local signing session for agents, with an MCP server, a client, a `policyGatedSigner` adapter, revocation and the x402 purchase flow. Fork acceptance 38/38.
- Added `/agents/connect`: dedicated signer, readiness, gas plan, and configs for Claude Code, Claude Desktop, Cursor, OpenAI Agents SDK, LangGraph and custom SDKs.
- Generated Proposal A with the real participants. It was fork-executed and verified. The Proposal B rehearsal passed with the real addresses. Added the final funding table and the x402 activation steps.

## 2026-12-06 — release published

- Published `@nweta/policy-sdk`, `@nweta/cli`, `@nweta/mcp` and `@nweta/tools` 0.1.0 to npm. The owner approved and ran the publication; registry checksums match the reviewed archives.
- Deployed the Worker (version e9ce24ea) and the Vercel frontend with the root auth, account menu and health statuses.
- The Privy approval-signing check now signs to the user's own code-free address. It verifies type, value, gas, calldata, nonce and signer, and its instructions describe the far-future nonce as impractical to include, not impossible.
- Documented the OpenAI Agents `tar` advisories and the tested override. Added a protected x402 buyer-token script and the agent-wallet commands. Refreshed the DeWEB artifact.

## 2026-12-06 — release gate

- Added four npm packages, built and verified but not published: `@nweta/policy-sdk`, `@nweta/cli`, `@nweta/mcp` and `@nweta/tools`. They include TypeScript declarations and a clean-install acceptance test (`scripts/test-packages.mjs`).
- Added exact payment-intent preparation (`intent.mjs`) and pinned mainnet circuit evaluation (`registered.mjs`). The CLI gains `pay-tx`, `verify` and `circuits`. The local MCP server now has eight read-only tools with strict argument checks.
- Hardened keystore decryption: KDF bounds and malformed-keystore rejection. Foundry interop verified in both directions.
- Authentication now runs from one Privy root for the whole app. The header shows an account menu and has a loading state, sign-in redirects honour `next`, and the wallet panel shows balances and an approval-signing check that never broadcasts.
- The cron now runs the d8 decision indexer. Migration 0008 separates d8 checkpoints from the legacy transfer indexer.
- Added config validation and detailed `/health` status. The x402 seller fails closed. The legacy bundler route is no longer opened by `LIVE_ENABLED`.
- Rewrote the environment templates, populated the production Wrangler vars, and added the Vercel safety flags.

## 2026-12-06 — activation closeout

- Applied Supabase migrations 0001–0006 to production, and added 0007 to grant `service_role` explicit DML, because newer projects grant nothing by default.
- Verified live Privy sign-in and persistence. Fixed a truncated `PRIVY_VERIFICATION_KEY` secret. Added a two-user isolation test (17/17).
- Added the agent acceptance page `/agents/accept`, CLI `inspect` and `accept-tx`, and `acceptAgreement` in the agreement module; `sdk.mjs` was restored to its frozen bytes.
- Verified hosted x402 against production purchase storage (12/12, chain fixture).
- Added the hardened Stage 3 executor, verifier and fork test (8/8).
- Onboarding now finishes into the app instead of looping back to preferences.

## Unreleased — shared policy protocol

- Added guardian-initiated delayed recovery to both account types and isolated human and agent nonces and brake states.
- Bounded TapeOut descriptor calls and added an estimate-derived gas limit to the policy SDK and fork rehearsal.
- Added exact-token and late-deposit checks, a reproducible circuit candidate manifest, and a mainnet freeze report.

- Consolidated the fixed-term human-agent account, 28 circuit designs and local developer tools on main.
- Reduced primitive circuit gate counts without changing C01’s approved bytes.
- Added a fork rehearsal for native REF and exact-token settlement checks in the shared policy account.

## Unreleased — development preview

- Initialized the Next.js frontend, Hono Workers API and Supabase PostgreSQL schema.
- Implemented demo payments, configurable live integration paths, currency presentation, voice intent interpretation, contact and preference management.
- Added the protected USDC account, TapeOut adapter, six-gate authorization circuit, deployment script and Foundry tests.
- Added guardian request review, recent on-chain transfer reads and pending approval handling.
- Added original landing/onboarding illustrations and the Printed Matter design contract.
- Added camera QR scanning, strict payment-code validation, offline payment guard and PWA service worker.
- Added product/developer README, contribution guidelines, security reporting guidance and initial license-status notice.
- Added the owner-authorized MIT license, coding-agent instructions, product and architecture specifications, route/API contract, TapeOut specification, ordered implementation backlog, acceptance gates and test strategy.

The initial baseline did not contain a durable indexer or notification lifecycle. The current unreleased work adds code-ready schema, adapters and safe configuration gates. No deployment, real-money launch or independent audit is claimed.

See [Git history](https://github.com/ometere123/nweta-/commits/main/) for exact commits and [CI history](https://github.com/ometere123/nweta-/actions) for actual test results.
## Unreleased

- Added versioned lifecycle migrations for account ownership, quotes/intents, requests, receipts, safety, recovery, indexing, notifications, idempotency, audit and support.
- Added deterministic provider boundaries and safe live-mode gates for FX, intent parsing and UserOperations.
- Added Worker rate/body limits, request IDs, scoped resource queries, payment preparation/submission, public expiring links, recovery/approval/notification/support routes and a scheduled bounded indexer.
- Hardened the protected account with delayed guardian-threshold recovery, factory owner rotation, policy cancellation and regression tests for bypass attempts.
- Added reviewed locale dictionaries/capability flags, recovery/request/notification/support UI routes and visual research notes.
- Hardened visual-capture browser tests for cold Next.js compilation and verified the mainnet TapeOut gate: no exact authorization circuit exists in the published factory scan, and the current unlisted factory implementation is not used or bypassed.

## 2026-12-07 final closeout
- Corrected every stale claim (no real payment, Stage 3 pending, account undeployed, packages unpublished, DeWEB pending, voice pending).
- Corrected attribution between Claude Code, the owner and the Privy approver.
- Judge page: mainnet demonstration section, 13 attributed receipts and complete evidence links.
- TapeKit gateway verified at /proof; TapeSend provenance recorded and the gate retained.
- TapeSend: seven public notices of historical demonstration events delivered on mainnet (nonces 32-38, 22,725,001,136,250 wei); inbox on /proof labels them historical.
