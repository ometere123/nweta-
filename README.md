# Nweta

**Money on your terms.**

Nweta is an accessibility-first digital financial application designed to help people send, receive and manage money through familiar languages, currencies and user-controlled financial safeguards.

[![Nweta CI](https://github.com/ometere123/nweta-/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ometere123/nweta-/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-682B35.svg)](LICENSE)
![Stage](https://img.shields.io/badge/stage-development%20preview-682B35)
![Network](https://img.shields.io/badge/network-X%20Layer-25201D)

[Quick start](#quick-start) · [Features](#features) · [Architecture](#architecture) · [Documentation](#documentation) · [Contributing](CONTRIBUTING.md)

<p align="center">
  <img src="frontend/public/images/connection.svg" width="320" alt="Nweta editorial illustration of two hands meeting across a shared financial receipt">
  <img src="frontend/public/images/independence.svg" width="320" alt="Nweta editorial illustration of personal financial independence">
</p>

*Original illustrations from Nweta's landing and onboarding experience. These are brand assets, not screenshots of a deployed service.*

> **Development preview:** Nweta is not an audited or publicly deployed financial service. Use the local demonstration without credentials or funds. Do not deposit real assets into the experimental contracts.

## Overview

Financial applications often assume that everyone can read complex instructions, navigate conventional interfaces, recognize unfamiliar payment details and understand the underlying technology.

Nweta aims to remove those barriers without taking control away from the individual. It combines familiar touch interactions, voice-guided payment initiation, local-currency presentation and deterministic financial policies. The intended audience includes older adults, people with limited literacy, people with disabilities, families and anyone who wants a more understandable financial experience.

Rather than asking users to learn blockchain mechanics, Nweta uses X Layer for stablecoin settlement and TapeOut for programmable payment authorization. AI interprets instructions; it does not independently approve or transfer funds.

Nweta is not currently a bank account, fiat exchange, remittance service or regulated deposit product. Currency displays represent estimated values of USDC, not separately held fiat balances.

## Features

| Capability | Current implementation |
| --- | --- |
| Send and receive | Guided payment review, protected USDC account, receive address and QR code; live path requires deployment |
| Voice and touch | Typed payment instructions in demo mode; microphone transcription and structured intent interpretation with configured speech/AI services |
| Currency abstraction | NGN, USD, GBP, EUR and GHS presentation; indicative FX and six-decimal USDC settlement calculations |
| Financial protection | Daily and per-payment limits, optional trusted approval, delayed policy changes and replay protection |
| TapeOut integration | Six-NAND-gate authorization circuit, circuit fingerprint checks and processor adapter |
| Transaction activity | Supabase-backed intent/receipt schema and a confirmation-aware Worker indexer; live RPC indexing remains configuration-gated |
| Account experience | Privy integration, preferences, contacts, signed ownership-challenge contract and delayed guardian recovery paths |
| QR payments | Camera scanning, chain and token validation, manual code entry fallback |
| Accessibility | Adjustable text, spoken details, keyboard navigation and reduced-motion styling; formal audit remains outstanding |
| PWA | Installation controls, public-asset caching and offline guard; financial pages and API responses are not cached |
| Developer playground | Local truth-table demonstration and a configured on-chain read-only evaluation path with fingerprint checks |

Some routes are still incomplete, and external integrations have not been exercised end to end. See [implementation status](docs/STATUS.md).

## Demo and quick usage

There is no public live demo URL yet. Run the frontend locally using the instructions below; it defaults to an explicitly labelled demo with sample balances and transactions.

1. Open [http://localhost:3000](http://localhost:3000) and choose **Get started**.
2. Select a display currency and accessibility preferences, then open the demo account.
3. Visit **Voice** and type `Send 5000 naira to Amara`.
4. Review the recipient, amount and settlement estimate, then confirm the demo payment.
5. Open the resulting receipt or **Activity**. No blockchain transaction is submitted.

For a blocked-payment example, enter `999999` NGN to the sample contact Amara. The demo's spending limits reject the payment.

To inspect the policy logic, open [http://localhost:3000/developers/playground](http://localhost:3000/developers/playground). Change the authorization, spending-limit and trusted-approval inputs. The local result is a simulation, not evidence of an on-chain transaction.

## Quick start

### Prerequisites

- Git and Node.js 22 or newer, with npm.
- Foundry (Forge and Cast) for Solidity development and deployment.
- Chromium installed through Playwright for browser tests.
- For live integration only: Supabase, Cloudflare, Vercel, Privy, OpenAI, Open Exchange Rates, verified X Layer RPC and deployed TapeOut/USDC/account contracts.

No API keys or wallet funding are needed for the local frontend demo or mock-based contract tests.

### 1. Clone and install

```bash
git clone https://github.com/ometere123/nweta-.git
cd nweta-

(cd frontend && npm install)
(cd backend && npm install)
```

The applications have independent package manifests and committed npm lockfiles. Use `npm ci` for reproducible installs.

### 2. Configure local files

From the repository root:

```bash
cp frontend/.env.example frontend/.env.local
cp backend/.dev.vars.example backend/.dev.vars
```

Keep `NEXT_PUBLIC_LIVE_ENABLED=false` for local demonstration. Do not put private credentials into frontend configuration.

### 3. Start the application

Terminal A — frontend:

```bash
cd frontend
npm run dev
```

Terminal B — backend (optional for the standalone demo):

```bash
cd backend
npm run dev
```

| Service | Local address |
| --- | --- |
| Frontend | http://localhost:3000 |
| Workers API | http://localhost:8787 |
| Developer playground | http://localhost:3000/developers/playground |

Check that the API is running:

```bash
curl http://localhost:8787/health
```

Expected response:

```json
{"ok":true,"service":"nweta-api"}
```

Protected routes require a valid configured authentication token; FX and speech endpoints require their respective provider credentials.

## Architecture

```mermaid
flowchart TD
    U["User · voice / touch"] --> W["Next.js frontend · Vercel"]
    W --> A["Hono API · Cloudflare Workers"]
    A --> P[("Supabase PostgreSQL")]
    A --> S["Speech / intent interpretation"]
    A --> F["Indicative FX provider"]
    W --> K["Privy user-controlled signer"]
    K --> V["Nweta protected USDC account"]
    V --> T["TapeOut processor · policy evaluation"]
    T --> V
    V --> X["USDC settlement · X Layer"]
    X --> W
```

The frontend handles presentation, user review and signing. Cloudflare Workers validates API requests and orchestrates private service integrations. Supabase stores application data; it is not the authoritative ledger for on-chain funds. **Cloudflare D1 is not used.**

### Payment protection

The experimental protected account is a purpose-built USDC vault, not yet an ERC-4337 account. The contract derives trusted authorization inputs and calls the TapeOut adapter before executing a transfer.

```text
AUTHORIZED =
    AUTHENTICATED
    AND WITHIN_LIMITS
    AND (NOT GUARDIAN_REQUIRED OR GUARDIAN_APPROVED)
```

The adapter checks the circuit shape, expected netlist and processor output. The circuit is encoded according to [TAP-02](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-02.md). Live X Layer compatibility still needs validation.

Policy updates have a 24-hour delay. Approval is tied to the exact recipient, amount, nonce, deadline and policy version. A trusted approver cannot initiate a transfer. The current fixed-owner, fixed-adapter vault needs a reviewed recovery strategy before real funds are used; processor unavailability can prevent withdrawal.

### Technology stack

| Layer | Technology |
| --- | --- |
| Web application | Next.js, React, TypeScript, CSS design tokens |
| Frontend hosting target | Vercel |
| API and hosting target | Hono, Cloudflare Workers, Wrangler |
| Database | Supabase PostgreSQL |
| Authentication | Privy, JOSE JWT verification |
| Blockchain | X Layer, Viem, USDC |
| Policy logic | TapeOut, Solidity, Foundry |
| Voice | OpenAI transcription and structured intent parsing, browser audio APIs |
| Monetary calculations | Decimal.js, BigInt |
| FX | Open Exchange Rates |
| QR | ZXing, qrcode.react |
| Quality | TypeScript, Vitest, Playwright, axe-core, Forge, GitHub Actions |

## Configuration

Use the versioned templates rather than inventing additional variable names.

### Frontend

See [frontend/.env.example](frontend/.env.example). All variables with `NEXT_PUBLIC_` are visible to the browser.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_LIVE_ENABLED` | Enable live flow only after acceptance testing; default false |
| `NEXT_PUBLIC_API_URL` | Workers API URL |
| `NEXT_PUBLIC_PRIVY_APP_ID` | Public Privy application identifier |
| `NEXT_PUBLIC_XLAYER_RPC_URL` | Browser-safe RPC endpoint, no privileged secret |
| `NEXT_PUBLIC_CHAIN_ID` | Verified network ID (configured default 196) |
| `NEXT_PUBLIC_USDC_ADDRESS` | Verified settlement token contract |
| `NEXT_PUBLIC_FACTORY_ADDRESS` | Deployed Nweta account factory |
| `NEXT_PUBLIC_HISTORY_START_BLOCK` | Optional earliest block for recent transfer reads |

### Backend

See [backend/.dev.vars.example](backend/.dev.vars.example) and [Wrangler configuration](backend/wrangler.jsonc). Use Workers secrets for private credentials.

| Variable | Purpose |
| --- | --- |
| `ALLOWED_ORIGIN` | Exact allowed frontend origin |
| `PRIVY_APP_ID`, `PRIVY_VERIFICATION_KEY` | Validate authenticated sessions |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Server-only database access |
| `OPENAI_API_KEY` | Voice transcription and intent interpretation |
| `OPEN_EXCHANGE_RATES_APP_ID` | FX data |
| `XLAYER_RPC_URL`, `CHAIN_ID` | Network connectivity and identity |
| `TAPEOUT_PROCESSOR_ADDRESS`, `TAPEOUT_CIRCUIT_ID` | Verified deployed circuit |

Do not commit `.env.local`, `.dev.vars`, private keys, seed phrases or deployment keystore passwords. This repository is public.

### API overview

| Method | Endpoint | Authentication |
| --- | --- | --- |
| GET | `/health` | No |
| GET | `/v1/rates` | No |
| POST | `/v1/quotes` | Required |
| GET / PATCH | `/v1/profile` | Required |
| GET / POST | `/v1/contacts` | Required |
| DELETE | `/v1/contacts/:address` | Required |
| POST | `/v1/voice/transcribe` | Required |
| POST | `/v1/voice/interpret` | Required |
| POST | `/v1/tapeout/evaluate` | Required |
| POST | `/v1/payments/prepare` | Required; idempotency key |
| POST | `/v1/payments/submit` | Required; live configuration and signed UserOperation |
| GET | `/v1/payments/:id` and `/v1/transactions` | Required |
| GET / POST / PATCH | `/v1/requests*`, `/v1/receipts/*`, `/v1/notifications*` | Required |
| GET / POST | `/v1/safety/*`, `/v1/recovery*` | Required |
| GET | `/v1/public/pay/:token`, `/v1/public/receipt/:token` | Public, expiring scoped token |

The quote and circuit endpoints are not transfer-authorization services. Payment preparation creates a server-bound review intent; only authenticated contract/UserOperation execution can move vault funds. Demo mode rejects live submission and never moves funds.

## Repository structure

```text
nweta-/
├── frontend/                    # Next.js UI, routes, assets and tests
│   ├── app/
│   ├── components/
│   ├── lib/
│   ├── public/
│   └── tests/
├── backend/                     # Hono Workers API
│   ├── src/
│   └── test/
├── contracts/                   # Solidity contracts, deployment and Foundry tests
├── circuits/                    # TapeOut netlist and truth-table vectors
├── supabase/migrations/         # PostgreSQL schema
├── scripts/                     # Independent circuit verification
├── docs/                        # Deployment and implementation status
├── .github/workflows/           # CI
├── style.md                     # Design authority
└── README.md
```

## Testing

Run from the repository root. Commands below do not require production credentials.

```bash
(cd frontend && npm ci && npm run typecheck && npm run test:unit && npm run build)
(cd frontend && npx playwright install chromium && npm test)
(cd backend && npm ci && npm run typecheck && npm test)
node scripts/check-circuit.mjs
(cd contracts && forge test -vv)
```

On a fresh Linux CI environment, use `npx playwright install --with-deps chromium` if system browser dependencies are missing.

GitHub Actions verifies the frontend, backend and Solidity jobs. See the [CI history](https://github.com/ometere123/nweta-/actions). The independent circuit checker should report `16/16 circuit vectors passed`. A passing test suite does not constitute an independent security audit or a full accessibility certification.

## Deployment

Deployment is intentionally separate from local development.

1. Verify the TapeOut processor and circuit on the intended X Layer network.
2. Generate a dedicated encrypted local deployment keystore and deploy the adapter and account factory.
3. Apply the Supabase PostgreSQL migration and configure server-only database access.
4. Deploy the Hono API from `backend/` to Cloudflare Workers.
5. Deploy the Next.js application from `frontend/` to Vercel.
6. Configure live credentials and contract addresses, then complete provider acceptance and security tests before enabling live mode.

Follow the detailed [deployment guide](docs/DEPLOYMENT.md). Do not use mainnet funds until recovery, external integrations, independent contract review and compliance requirements are resolved.

## Roadmap and status

**Current stage:** code-ready development preview, not an audited or activated financial service.

- **Core implemented:** consumer and developer interfaces, demo payments, protected vault and TapeOut adapter, deterministic provider gates, QR scanner, PWA, recovery contract path, durable lifecycle schema, idempotent payment preparation, notification preferences, public scoped-link APIs, scheduled indexer and automated tests.
- **External activation still required:** verified X Layer processor/account deployment, real ERC-4337 EntryPoint/bundler/paymaster choice, Supabase/Workers/Vercel/Privy credentials, provider acceptance, real multilingual speaker validation, browser screenshots/manual accessibility review, independent audit and legal/privacy approval.
- **Pre-release gates:** deployed network/provider tests, reproducible dependency locks, independent contract audit, privacy and legal review, accessibility testing with users.
- **Future financial integrations:** fiat deposits and withdrawals, local bank/mobile-money rails and remittance corridors.

See [implementation status](docs/STATUS.md) for limitations and [changelog](CHANGELOG.md) for progress.

## Documentation

| Document | Description |
| --- | --- |
| [style.md](style.md) | Visual identity, tokens and interface principles |
| [AGENTS.md](AGENTS.md) / [CLAUDE.md](CLAUDE.md) | Coding-agent mandate |
| [PRODUCT.md](PRODUCT.md) | Locked MVP product requirements |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Architecture, trust boundaries and target decisions |
| [ROUTES.md](ROUTES.md) | Page and API requirements |
| [CIRCUITS.md](CIRCUITS.md) | TapeOut circuit specification |
| [IMPLEMENTATION.md](IMPLEMENTATION.md) | Ordered remaining engineering backlog |
| [ACCEPTANCE.md](ACCEPTANCE.md) | Code-ready, hackathon-ready and production gates |
| [TESTING.md](TESTING.md) | Test and browser verification standards |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Environment setup and deployment acceptance |
| [docs/STATUS.md](docs/STATUS.md) | Actual implementation state and known limitations |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Development workflow and pull requests |
| [SECURITY.md](SECURITY.md) | Responsible security reporting and fund safety |
| [CHANGELOG.md](CHANGELOG.md) | Development changes |
| [circuits/authorization.json](circuits/authorization.json) | Circuit definition and truth table |

## Contributing and support

Report ordinary bugs, accessibility issues or feature requests through [GitHub Issues](https://github.com/ometere123/nweta-/issues). Include reproduction steps, expected behavior and the relevant commit. Never attach a private key, real financial data or credentials.

For contributions, read [CONTRIBUTING.md](CONTRIBUTING.md) and submit a focused pull request. For potential security vulnerabilities, follow [SECURITY.md](SECURITY.md) instead of filing public exploit details.

There is no staffed customer-support channel or production financial service at this stage.

## License

Nweta is licensed under the [MIT License](LICENSE). Existing file-level notices and third-party license terms remain applicable. See [licensing notes](LICENSE.md). This does not certify the software for real-money use.

---

**Nweta — Money on your terms.**
