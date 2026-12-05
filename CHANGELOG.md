# Changelog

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
