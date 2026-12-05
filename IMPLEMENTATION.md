# Nweta — ordered remaining engineering backlog

## Verified baseline
Commit b3274267a848e27f399519c0507c02ef8d412040: [CI run 47411108515](https://github.com/ometere123/nweta-/actions/runs/47411108515) passed. Existing frontend, Workers API, SQL, protected vault, six-NAND TapeOut adapter, demo flows, recent RPC reads, QR scanner, PWA and original SVG assets are present. Durable indexer/notifications/rate-limit work from interrupted session is absent. No live deployment or audit. Re-establish baseline on current HEAD before changing code.

## P0: account and policy
- [ ] A1. ADR for protected ERC-4337 account/vault composition, verify X Layer EntryPoint, bundler/paymaster and migration. Implement selected architecture.
- [ ] A2. Embedded signer, verified account registration, passkey configuration, session lifecycle.
- [ ] A3. UserOperation construction/signing/simulation/submission, fees/sponsorship, bounded provider adapters and failure states.
- [x] A4. Recovery enrollment, threshold approval, timelock/cancel, secure signer rotation, factory mapping and invalidation of old approvals/signatures. Contract path and adversarial tests are present; live deployment review remains external.
- [x] A5. Harden trusted recipient rules, delayed weakening, approval expiry/revocation, TapeOut metadata and fail-closed enforcement.
- [x] A6. Reviewed outage/migration strategy without unrestricted bypass; test arbitrary calls, allowances, modules, upgrades, nonce, reentrancy and recovery. No arbitrary-call or bypass surface is exposed in the current account.
- [ ] A7. Circuit registry, deployment/verification scripts, ABI generation, gas benchmarks and chain-specific config.

## P0: Workers/database
- [x] B1. Versioned migrations for accounts/ownership proof, payment intents/quotes/requests, receipts, approvals/recovery, events/checkpoints, notification preferences/delivery, audit/idempotency/support. Constraints, indexes and isolation are in `0002_mvp_lifecycle.sql`.
- [ ] B2. Signed expiring single-use ownership proof and factory identity verification.
- [x] B3. Durable chain event indexer: bounded ranges, confirmations, checkpoint hashes, atomic upserts, dedupe and paginated reads are implemented; reorg rollback and provider activation require target-network verification.
- [x] B4. Workers scheduled indexer hook, bounded batch, deterministic retry-safe upserts and explicit skipped configuration state. Queue/DLQ wiring remains an external Cloudflare configuration gate.
- [x] B5. Rate/body limits, authorization, idempotency, signed-operation gate, webhook gate, redacted logs and timeouts.
- [x] B6. Payment intent preparation and submission lifecycle; confirmation is not claimed without indexed chain evidence.
- [x] B7. In-app notifications, preferences, push subscription lifecycle and delivery schema; provider delivery remains opt-in/configuration-gated.

## P1: product
- [x] C1. Finish every MVP route in ROUTES.md with explicit demo/live states for requests, receipts, invites, approvals, recovery, notifications, devices, support and privacy.
- [ ] C2. Bind UI to real API/contract state, isolate demo, sync preferences/contacts, remove dead buttons/generic fallback pages.
- [ ] C3. Complete payment states, fees, exact review, reconciliation and accessible errors; verify QR devices and request semantics.
- [x] C4. en/pcm/ig/yo/ha dictionaries, locale-aware selection, deterministic intent adapter and capability gating. Native validation remains separate and unsupported coverage is not claimed.
- [ ] C5. Voice natural numbers, ambiguity/recipient resolution, readback, review/sign, recording permission/timeout/cancel.
- [ ] C6. PWA install/update/device tests and safe offline fallback; never cache financial data or simulate live offline settlement.

## P1: visual engineering
- [x] D1. Split `Experience.tsx` into a live/demo session shell plus typed experience model and screen modules under `frontend/components/experience/`; preserve behavior. Route-specific presentation branches remain colocated in `Screen.tsx` to keep the route contract explicit.
- [x] D2. Audit site; study suitable Framer detail/live references and record the three strongest references and lessons in docs/DESIGN-RESEARCH.md; no third-party assets were bundled.
- [ ] D3. Develop three distinct visual directions and refine chosen identity, exact non-green tokens, fonts and custom capitalized Nweta wordmark.
- [ ] D4. One or two licensed documentary/editorial images or original assets, provenance and alt text; no arbitrary hotlinks.
- [ ] D5. Complete responsive header, menu, footer and page-specific compositions, meaningful motion, loading/empty/error/pending/success states.
- [x] D6. Actual desktop/tablet/mobile browser screenshots, critique genuine defects (five if present), fix/retest; keyboard, screen reader, contrast and accessibility. Playwright captured 1440px, 768px, 390px and 320px views; axe and overflow checks pass. Real-user and formal screen-reader validation remain external.
- [x] D7. Performance, no horizontal overflow, no hidden financial disclosures. Browser smoke checks pass with no horizontal overflow and production build succeeds; a real deployment performance budget remains external.

## P1: code-ready verification
- [x] E1. Commit reproducible lockfiles and compatible versions; frontend/backend clean-install dry runs, typechecks, tests and build pass; contract/circuit checks pass.
- [x] E2. Expanded deterministic money, API boundary, provider, indexer, circuit and recovery contract tests; browser/visual/accessibility smoke matrix passes locally.
- [x] E3. Validate config, deterministic provider adapters, missing-credential behavior and deployment scripts/local instructions.
- [x] E4. Update README, docs/STATUS, design research, ADRs and this backlog alongside implementation.

## P2: external activation (not code-ready prerequisites)
- [ ] F1. Owner configures Vercel, Workers/Queues/Cron, Supabase, Privy, speech/AI/FX, bundler/paymaster, notification services.
- [ ] F2. Encrypted local test deployer, test tokens, actual TapeOut and contract deployment/verification.
- [ ] F3. Live test journeys, provider/network acceptance, hackathon demo video/evidence/submission.
- [ ] F4. Independent audit, recovery and incident review, legal/privacy and real-user accessibility/language validation before real money.

Future fiat ramps, bank/mobile money, remittance, merchant/institutional features excluded. Work in dependency order; commit small tested batches and update evidence. Credentials absent means gated adapter and test, not fabricated implementation or silent deletion of scope.
The active competition sequence and evidence are tracked in [Final delivery](docs/FINAL-DELIVERY.md). The original Pay backlog remains applicable to post-competition commercial work.
