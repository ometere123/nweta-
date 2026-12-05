# Nweta — mandatory engineering mandate

Work directly on `main`. Use PAPITO <45469370+ometere123@users.noreply.github.com> for both Git identities and omit attribution trailers. Keep [Final delivery](docs/FINAL-DELIVERY.md) current.

Codex and Claude Code share this repository and the same release freeze. At session start, check the working directory, local changes and remote main. Read [Handover](docs/HANDOVER.md), [Release candidate](docs/RELEASE-CANDIDATE.md) and [Circuit efficiency](docs/CIRCUIT-EFFICIENCY.md), then resume the first incomplete implementation task with its existing evidence. Update the handover after each significant milestone and verify commit metadata before pushing. No additional branches or force pushes.

The preferred release uses shared exact micro-USDC arithmetic and a two-output native REF root. The 0.10 OKB envelope is a planning target. Mainnet broadcasting, spending and publication remain frozen pending explicit owner approval.

Controlled deployment proceeds one separately approved stage at a time. Record the exact ceiling, next nonce, transaction hashes, actual fees and verified receipt-derived identifiers in the [deployment journal](docs/DEPLOYMENT-JOURNAL.md). Pending proposals convey no signing or spending authority.

Nweta Protocol serves humans, agents and developers through Pay, Agents, Agreements, Studio, Library, Proof and Developers. Preserve the consumer application and prioritize the fixed-term human-agent agreement and independently replayable decisions for the competition.

Finish the agreed MVP in actual, executable, tested code. Missing credentials are not a reason to omit implementable features. No deployments, funding, real transactions or external configuration without separate owner authorization.

## Read first
[PRODUCT.md](PRODUCT.md), [ARCHITECTURE.md](ARCHITECTURE.md), [ROUTES.md](ROUTES.md), [CIRCUITS.md](CIRCUITS.md), [IMPLEMENTATION.md](IMPLEMENTATION.md), [ACCEPTANCE.md](ACCEPTANCE.md), [TESTING.md](TESTING.md), [style.md](style.md), [SECURITY.md](SECURITY.md), [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), [docs/STATUS.md](docs/STATUS.md).

## Active competition priority

For the TapeOut Accelerate submission, follow [docs/HACKATHON.md](docs/HACKATHON.md) first. It supersedes the order of the commercial implementation backlog, not its eventual scope or safety requirements. Prioritize a genuine circuit registration on a verified existing processor, a self-controlled small payment demonstration and accessible judge experience. Do not pursue a dedicated processor, full sponsorship, recovery expansion or broad localization as prerequisites to a clearly labeled hackathon prototype. No deployment/broadcast without separate owner approval.

## Non-negotiables
- Exact name Nweta, tagline Money on your terms. No lowercase brand, no punctuation, no green brand palette. No generic AI/fintech templates.
- Next.js React TypeScript frontend on Vercel; Hono API on Cloudflare Workers; Supabase PostgreSQL, **no D1**. X Layer and USDC settlement; TapeOut must enforce meaningful financial policy.
- Voice and touch converge on explicit review and user-controlled authorization. AI never signs or independently transfers funds.
- Separate indicative currency display/entry from actual USDC settlement. No fictional fiat balances, bank payouts or off-ramps.
- Never trust client-supplied authorization booleans, quotes or HTTP success as evidence of settlement. No alternate calls, allowances, recovery or upgrade paths may silently bypass policy. No admin custody.
- No private keys, seeds, secrets or financial data in Git, fixtures, public env or logs. Use encrypted local deployment keystores later. Live mode defaults false.
- Future fiat ramps, remittances, savings and merchant/institutional features are outside MVP.

## Workflow
1. Inspect current Git state, routes, contracts, migrations and CI; preserve working code and unrelated changes. Establish baseline using TESTING.md.
2. Work through P0/P1 in IMPLEMENTATION.md in dependency order. Verify official provider ABI/SDK compatibility; use gated, testable adapters when external credentials are unavailable.
3. Refactor Experience.tsx into route-specific components, feature modules, hooks and typed services without losing functionality. Complete every MVP route and all loading/empty/error/pending/success states.
4. Follow style.md: editorial, accessible, deliberately composed; use one or two licensed documentary/editorial images, not generic templates. Research Framer and reference libraries, capture real browser screenshots at desktop/tablet/mobile, critique and fix genuine defects.
5. Implement migrations, tests, provider configuration, rejection paths and secure defaults. Commit lockfiles. Make small, reviewable commits on main.
6. Update docs/STATUS.md, README, CHANGELOG, configuration examples and backlog alongside code. Record exact test results and remaining gaps. Never claim live integration, independent audit or accessibility conformance from mocks.
7. Complete ACCEPTANCE.md code-ready gates. External activation and production approval remain separate. Report branch/commit, changed files, commands, pass/fail results and blockers.

A feature is code-ready only when implementation, configuration interface, authorization, failure states, tests and documentation exist. A disabled route or scaffold alone is not completion.
