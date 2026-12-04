# Nweta — ordered remaining engineering backlog

## Verified baseline
Commit b3274267a848e27f399519c0507c02ef8d412040: [CI run 47411108515](https://github.com/ometere123/nweta-/actions/runs/47411108515) passed. Existing frontend, Workers API, SQL, protected vault, six-NAND TapeOut adapter, demo flows, recent RPC reads, QR scanner, PWA and original SVG assets are present. Durable indexer/notifications/rate-limit work from interrupted session is absent. No live deployment or audit. Re-establish baseline on current HEAD before changing code.

## P0: account and policy
- [ ] A1. ADR for protected ERC-4337 account/vault composition, verify X Layer EntryPoint, bundler/paymaster and migration. Implement selected architecture.
- [ ] A2. Embedded signer, verified account registration, passkey configuration, session lifecycle.
- [ ] A3. UserOperation construction/signing/simulation/submission, fees/sponsorship, bounded provider adapters and failure states.
- [ ] A4. Recovery enrollment, threshold approval, timelock/cancel, secure signer rotation, factory mapping and invalidation of old approvals/signatures.
- [ ] A5. Harden trusted recipient rules, delayed weakening, approval expiry/revocation, TapeOut metadata and fail-closed enforcement.
- [ ] A6. Reviewed outage/migration strategy without unrestricted bypass; test arbitrary calls, allowances, modules, upgrades, nonce, reentrancy and recovery.
- [ ] A7. Circuit registry, deployment/verification scripts, ABI generation, gas benchmarks and chain-specific config.

## P0: Workers/database
- [ ] B1. Versioned migrations for accounts/ownership proof, payment intents/quotes/requests, receipts, approvals/recovery, events/checkpoints, notification preferences/delivery, audit/idempotency/support. Constraints, indexes, transactions and isolation.
- [ ] B2. Signed expiring single-use ownership proof and factory identity verification.
- [ ] B3. Durable chain event indexer: bounded backfill, confirmations, checkpoint hashes, atomic upserts, dedupe, reorg rollback, pagination.
- [ ] B4. Workers Cron/Queues, bounded concurrency, retries/backoff/DLQ, reconciliation, local fixtures. No D1.
- [ ] B5. Rate/body limits, authorization, idempotency, verified webhooks where used, redacted logs, timeouts and provider budgets.
- [ ] B6. Complete payment intent lifecycle and quote review; confirm only from verified chain evidence.
- [ ] B7. In-app notifications, preferences, opt-in email/push adapters, subscriptions, deduplication/retries and read state.

## P1: product
- [ ] C1. Finish every MVP route in ROUTES.md: requests, receipts, invites, approvals, recovery, notifications, devices, support/privacy.
- [ ] C2. Bind UI to real API/contract state, isolate demo, sync preferences/contacts, remove dead buttons/generic fallback pages.
- [ ] C3. Complete payment states, fees, exact review, reconciliation and accessible errors; verify QR devices and request semantics.
- [ ] C4. en/pcm/ig/yo/ha dictionaries, locale-aware formatting, speech adapters, capability gating, TTS/STT. Native validation separate; never pretend unsupported coverage works.
- [ ] C5. Voice natural numbers, ambiguity/recipient resolution, readback, review/sign, recording permission/timeout/cancel.
- [ ] C6. PWA install/update/device tests and safe offline fallback; never cache financial data or simulate live offline settlement.

## P1: visual engineering
- [ ] D1. Split Experience.tsx into route layouts, feature modules/hooks/services and custom primitives; preserve behavior.
- [ ] D2. Audit site; study at least five suitable Framer detail/live references when accessible, record three strongest and lessons in docs/DESIGN-RESEARCH.md; use reference library in style.md, check licenses.
- [ ] D3. Develop three distinct visual directions and refine chosen identity, exact non-green tokens, fonts and custom capitalized Nweta wordmark.
- [ ] D4. One or two licensed documentary/editorial images or original assets, provenance and alt text; no arbitrary hotlinks.
- [ ] D5. Complete responsive header, menu, footer and page-specific compositions, meaningful motion, loading/empty/error/pending/success states.
- [ ] D6. Actual desktop/tablet/mobile browser screenshots, critique genuine defects (five if present), fix/retest; keyboard, screen reader, contrast and accessibility.
- [ ] D7. Performance, no horizontal overflow, no hidden financial disclosures.

## P1: code-ready verification
- [ ] E1. Commit reproducible lockfiles and compatible versions; clean install/build/typecheck/test.
- [ ] E2. Expand unit/integration/migration/contract fuzz/invariant/browser/visual/accessibility suites per TESTING.md.
- [ ] E3. Validate config, test provider adapters and missing credentials, deployment scripts and local instructions.
- [ ] E4. Update README/CHANGELOG/docs/STATUS/routes/acceptance evidence alongside implementation.

## P2: external activation (not code-ready prerequisites)
- [ ] F1. Owner configures Vercel, Workers/Queues/Cron, Supabase, Privy, speech/AI/FX, bundler/paymaster, notification services.
- [ ] F2. Encrypted local test deployer, test tokens, actual TapeOut and contract deployment/verification.
- [ ] F3. Live test journeys, provider/network acceptance, hackathon demo video/evidence/submission.
- [ ] F4. Independent audit, recovery and incident review, legal/privacy and real-user accessibility/language validation before real money.

Future fiat ramps, bank/mobile money, remittance, merchant/institutional features excluded. Work in dependency order; commit small tested batches and update evidence. Credentials absent means gated adapter and test, not fabricated implementation or silent deletion of scope.
