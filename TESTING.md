# Nweta — testing and verification

Run `node --test protocol/*.test.mjs` and `node protocol/generate.mjs` for the shared policy portfolio. To rehearse flagship TapeOut registration against an Anvil X Layer mainnet fork listening on localhost, run `node protocol/rehearse-registration.mjs 8562`. The script restores its local snapshot. The original application suites remain required.

## Current baseline commands

Node 22+, npm, Foundry and Chromium. From root:

```bash
(cd frontend && npm install && npm run typecheck && npm run test:unit && npm run build)
(cd frontend && npx playwright install chromium && npm test)
(cd backend && npm install && npm run typecheck && npm test)
node scripts/check-circuit.mjs
(cd contracts && forge test -vv)
```

Use npm ci after committing lockfiles. Linux CI may need playwright install --with-deps chromium. [CI run 47411108515](https://github.com/ometere123/nweta-/actions/runs/47411108515) passed on b327426; rerun for actual HEAD. No production secrets for mock tests.

## Required expanded test matrix

| Layer | Scenarios |
| --- | --- |
| Money | Zero/negative/malformed/overflow/precision, rounding, stale or missing FX, no float settlement |
| Auth | JWT issuer/audience/signature/expiry, session revocation, ownership proof replay and subject isolation |
| Payments | Valid, over-limit, insufficient balance, expiry, replay, duplicate, recipient/quote/fee change, pending/reverted/confirmed |
| Account abstraction | Wrong chain/EntryPoint, invalid signature/op, simulation fail, sponsor denial, timeout/retry |
| Contracts | Approval binding, daily rollover, delayed weakening, recovery threshold/delay/cancel/rotation, reentrancy, bypass calls/allowances, processor error |
| Circuits | All 16 baseline inputs, malformed shape/hash/output, new vectors; actual processor reads when authorized |
| Database | Fresh and upgrade migrations, constraints, transactions, cross-user isolation, idempotency and token expiry |
| Indexer | Incoming/outgoing events, duplicates/order, rollback, restart, provider fail, queue retry/DLQ, pagination |
| Notifications | Dedup/read/consent/opt-out/retry, verified subscription, no sensitive preview |
| Voice/i18n | Dictionary parity, numeral format, ambiguity, unsupported locale, transcription failure, correction, no payment authority |
| QR | Valid request/address, wrong chain/token, malformed params, amount, permission/fallback |
| PWA | Install/update, offline, cache privacy, no payment offline |
| Browser | Landing/onboarding, payment success/reject, voice, receive/request, safety/approval/recovery, activity/receipt/settings/developer |
| API security | Rate/body limits, origin, idempotency, webhook signature/replay, resource auth, redacted logs |

Use deterministic provider mocks and local chain/database fixtures. Never test destructively against real user accounts. Expand Foundry fuzz and invariants, adversarial processor/token mocks and policy-change-between-review/execution cases; record real gas benchmarks. Fork/read-only live tests need configured RPC; no broadcast without authorization.

## Visual acceptance
Actual Chromium 1440x900 desktop, 768x1024 tablet, 390x844 mobile, 320px narrow, zoom/text scaling. Capture landing, onboarding, dashboard, review, voice, safety, activity, developer and mobile menu. Inspect screenshots, record genuine defects, fix and recheck. Keyboard focus, Escape, menu close, accessible labels, contrast, reduced motion, screen reader and overflow. axe is not WCAG certification.

## CI and evidence
Separate frontend/backend/database/contract jobs. Run all required scripts, not only build. Publish redacted reports/screenshots and dependency/license audit findings. Do not weaken tests for green CI. Report commit, command, environment, pass/fail/skipped count, artifacts, residual risks and corrective action. Distinguish mock/live and independent audit.

Live provider/network acceptance after owner configuration: real authentication/recovery, sponsor, rates, speech, queue delivery, data isolation, actual TapeOut vectors and protected test settlement. Production requires independent security and legal/user validation.
