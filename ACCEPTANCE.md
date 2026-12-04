# Nweta — definition of done

Do not assign arbitrary completion percentages. Mark PASS only with observed evidence; BLOCKED must identify dependency and required action. Demo/mock success is not live integration success.

## Code-ready MVP

| ID | Gate | Evidence |
| --- | --- | --- |
| AC01 | Clean install with committed locks, build/typecheck | CI logs and versions |
| AC02 | All MVP routes functional and protected resources authorized | Route matrix and E2E |
| AC03 | Demo never moves funds; live fails safely on missing config | Browser/API negative tests |
| AC04 | Auth/session/provisioning, signed ownership proof, passkey integration | Provider mocks, invalid/expired proof |
| AC05 | UserOperations, simulation, sponsorship and failures | Bundler/paymaster mocks, documented live gate |
| AC06 | No policy bypass through call/allowance/module/upgrade/recovery | Contract invariants and threat review |
| AC07 | Recovery threshold/delay/cancel/rotation, old authority invalidated | Adversarial tests |
| AC08 | Exact reviewed recipient/amount; replay/expired/over-limit rejected | Unit/contract/E2E |
| AC09 | Voluntary scoped approval, expiry/revoke/change invalidation | Contract/UI tests |
| AC10 | TapeOut shape/hash/output verified; 16 baseline and new vectors | Simulator and mock contracts |
| AC11 | Processor failure closed; reviewed recovery/migration, no admin drain | Failure tests |
| AC12 | Exact amount/FX arithmetic, quote expiry, fees | Boundary and stale quote tests |
| AC13 | Persistent event indexing, atomic checkpoints, duplicates/reorgs, pagination | Event/migration/queue tests |
| AC14 | Persistent requests/receipts/invites; expiring revocable minimal tokens | Access/isolation/share tests |
| AC15 | Notifications/read state/preferences/email/push adapters/retry | Unit/integration |
| AC16 | Five dictionaries and provider adapters, capability gating | Locale parity/mocks; native validation separate |
| AC17 | Voice/touch converge on review/sign; AI cannot authorize | E2E and malicious/ambiguous input |
| AC18 | QR validates chain/token/recipient/amount; fallback | Unit/browser; device separate |
| AC19 | PWA install/update/offline; no private caching or settlement offline | Service worker/browser tests |
| AC20 | Auth/CORS/body/rate limits/idempotency/webhook verification/log redaction | Negative tests |
| AC21 | Fresh/upgrade migrations and user isolation | Database integration |
| AC22 | Modular custom UI, no dead buttons/template slop, consistent brand | Code review and screenshots |
| AC23 | Desktop/tablet/mobile, keyboard/focus/contrast/reduced motion | Browser/axe and manual |
| AC24 | Accurate README, docs, config and deployment instructions | Link/config checks |

## Hackathon-ready (external activation)
- [ ] Vercel and Workers/Supabase configured and deployed.
- [ ] Verified actual X Layer TapeOut processor and 16 vectors.
- [ ] Real protected test settlement, blocked transaction and trusted approval demonstrated.
- [ ] Actual configured sponsorship, auth, voice and FX verified where claimed.
- [ ] Demo video and developer portal show truthful network evidence, no secrets.

## Production launch-ready
- [ ] Independent contract/application audit and remediation.
- [ ] Recovery/outage/custody/incident response approved.
- [ ] Legal/regulatory/privacy/retention review in launch jurisdictions.
- [ ] Provider reliability/liquidity/fee risks assessed.
- [ ] Accessibility and language validation with real users.
- [ ] Monitoring, backup/restore, reconciliation and abuse controls.
- [ ] Owner explicitly authorizes production activation.

Future fiat features excluded from MVP. No real funds before production gates.
