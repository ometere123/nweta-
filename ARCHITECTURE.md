# Nweta — architecture

Pay and the fixed-term human-agent account are two entry points to shared policy and evidence. Studio compiles reviewed templates from the Library. Agreements binds scoped authority to consent and an exact terms digest. Agents and Pay submit intents to their respective account contracts. Proof and developer tooling use circuit metadata and execution evidence. Current implementation coverage is tracked in [Final delivery](docs/FINAL-DELIVERY.md).

```mermaid
flowchart TD
 U[User: voice or touch] --> F[Next.js frontend on Vercel]
 F --> A[Hono API on Cloudflare Workers]
 A --> DB[(Supabase PostgreSQL)]
 A --> V[Speech and FX providers]
 A --> Q[Queues and Cron]
 Q --> I[Verified event indexer]
 I --> DB
 F --> S[User-controlled signer / protected account]
 S --> B[Bundler / paymaster when supported]
 B --> C[Protected execution on X Layer]
 S --> C
 C --> T[TapeOut policy evaluation]
 T --> C
 C --> X[USDC settlement]
 X --> I
```

Vercel delivers UI and public config. Workers hosts all private APIs, orchestration, provider secrets and jobs. Supabase PostgreSQL holds application data and indexed views; not authoritative on-chain balances or spend permissions. **No D1.** Chain state governs funds.

## Baseline and target
| Domain | Existing | Target |
| --- | --- | --- |
| UI | Catch-all route, Experience.tsx | Route layouts, feature modules, typed services, custom primitives |
| Identity | Privy embedded signer, JOSE | Passkeys, verified registration, session/recovery lifecycle |
| Account | Fixed-owner/adapter vault | Reviewed protected ERC-4337 composition or account, sponsorship and recovery |
| API | Hono core endpoints | Domain services, authorization, idempotency, retries, audit |
| Data | Initial SQL migration | Durable intent, event, approval, recovery and notification schemas |
| History | Local receipts/recent RPC reads | Confirmed indexed events, reorgs, pagination and sync |
| TapeOut | Pinned authorization v1 | Verified processor, versioned reusable policy circuits |
| Voice | Basic transcription/intent path | Locale adapters, ambiguity, TTS/STT, validation |

Frontend feature boundaries: accounts, payments, currencies, voice, activity, contacts, safety, recovery, notifications; shared brand/navigation/primitives and chain/API/money/i18n services. Backend domain modules and provider adapters separated from Worker bindings. Preserve working code.

## Account architecture decision gate
Current vault has immutable owner and adapter; factory maps owner to account. Evaluate reviewed smart-account-controlled vault versus dedicated policy-enforcing smart account. Confirm actual X Layer EntryPoint version/addresses, bundler/paymaster capability and signing rules. Document decision and migration; arbitrary calls, allowances, modules, owner rotation and upgrades must never silently bypass safeguards. Recovery requires threshold, delay, cancellation, replay protection and notifications; no admin drain. Processor outage must fail closed for normal payments; implement reviewed migration/recovery mechanism before funds are at risk. Do not invent addresses.

## Financial lifecycle
Canonical amount is integer USDC base units (six decimals, verify token). Decimal.js/BigInt; decimal strings at API boundaries. Quote includes currency, amount, exact units, source, timestamp, expiry and fees; refresh changed quote and require renewed review. Intent lifecycle: draft → quoted → reviewed → authorized/awaiting approval → submitted → confirmed/reverted; blocked/expired/canceled explicit. Never mark confirmed from client claim or AI.

Approval binds chain, account, recipient, token/amount, nonce, expiry and policy version. Authenticated resource access and idempotency scoped to subject and operation; different payload under same key rejected.

## Persistence and jobs
Versioned migrations for accounts/ownership proofs, intents/quotes, requests/receipts, approvals/recovery, events/checkpoints, notifications/subscriptions/delivery, audit/idempotency/support. Constraints, indexes, atomic transactions, isolation/RLS/service-role restrictions and retention. No private keys. Signed expiring single-use account registration proof. Verify factory identity on-chain.

Index bounded block ranges with confirmation policy, checkpoint hashes, deduplication and atomic updates; rollback affected derived records on reorg and resume. Cron/Queues with retries/backoff, DLQ and idempotent consumers. Notifications: in-app plus opt-in email/push adapters; no sensitive previews by default.

## Security
JWT signature/issuer/audience/expiry and per-resource authorization; CORS not authorization. Body limits, rate limits by subject/IP, provider budgets, timeouts, redacted errors and correlation IDs. Verify webhook signature/time/replay when used. Never trust client booleans as policy inputs. No personal information on-chain. Live config gated, defaults false.

## Required ADRs
Account/EntryPoint choice, recovery and factory migration, TapeOut versioning/outage strategy, indexer finality/reorg policy, language/provider matrix, public share token/privacy. Maintain env templates and deploy separately per docs/DEPLOYMENT.md only on owner instruction.
