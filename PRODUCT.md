# Nweta — product requirements

**Money on your terms**

Nweta is programmable financial policy and agreement infrastructure for humans, AI agents and developers. The shared Protocol supports Pay, Agents, Agreements, Studio, Library, Proof and Developers. The existing payment experience remains in scope. The first shared agreement is the fixed-term human-agent demonstration described in [Protocol v2](docs/PROTOCOL-V2.md).

## Purpose and audience
Make financial independence accessible regardless of age, literacy, disability, language or technical experience. Nweta Pay gives consumers stablecoin settlement and user-controlled safeguards. Initial use cases reflect Nigerian needs with global ambition. Market demand and usability still require validation.

| Audience | Job | Design implication |
| --- | --- | --- |
| Everyday consumers | Send, receive and understand money | Plain amounts and receipts |
| Older adults | Transact independently with optional support | Large targets and voluntary safeguards |
| People with limited literacy | Interact without complex text | Voice, readback and correction |
| Users with disabilities | Access the same product through different modes | Keyboard, screen reader, audio and touch |
| Families/trusted people | Assist without taking custody | Limited, revocable roles |
| Judges/developers | Verify real integration | Separate technical portal |

## Locked MVP

| ID | Requirement |
| --- | --- |
| PR01 | Responsive public site, consumer PWA, signup/login and onboarding. |
| PR02 | Embedded user-controlled signer, passkeys where supported, protected account, gas abstraction and secure recovery. |
| PR03 | Verified balance, contacts, send, receive, QR scanning, persistent requests and shareable receipts. |
| PR04 | USD/NGN/GBP/EUR/GHS display and amount entry; exact USDC base units, indicative timestamped FX and transparent fees. |
| PR05 | Voice and typed instruction, validated intent, ambiguity clarification, recipient resolution and spoken confirmation. |
| PR06 | English, Nigerian Pidgin, Igbo, Yoruba and Hausa dictionaries/provider adapters; enable each only after appropriate validation. |
| PR07 | On-chain daily/per-payment limits, trusted recipient rules, delayed weakening, optional additional approval and revocation. |
| PR08 | Recovery enrollment, threshold approval, waiting period, cancellation, secure signer rotation and processor outage strategy. |
| PR09 | Durable history/indexer, pending/reverted/confirmed status, notifications and cross-device preferences. |
| PR10 | Developer portal with circuit identity, netlist, vectors, actual evaluation and verifiable network evidence when configured. |
| PR11 | Complete routes, accessible preferences, offline guard, privacy controls and working support entry. |
| PR12 | Environment templates, migrations, tests, deployment scripts and truthful demo/live distinction. |

## User journeys
- Payment: account → verified recipient → amount/currency → quote/review (exact USDC, fees, expiry) → user authorization → enforced TapeOut policy → submitted → confirmed/reverted → receipt.
- Voice: record/type → parse proposed intent → clarify ambiguity → resolve recipient → same payment review and authorization. Voice is not proof of identity.
- Approval: exact request → trusted approver verifies and approves/declines → owner authorizes execution → contract checks current conditions. Changed or expired intent invalidates prior approval.
- Receive: supported account/network/asset → QR or opaque request link → verified settlement → paid status. Screenshot is not payment evidence.
- Recovery: voluntary enrollment → proposed new signer → threshold approval → delay/alerts/cancel → secure rotation with old authority invalidated. No hidden admin custody.

## Currency semantics
Example: 5 USD corresponds to 9,000 NGN at an illustrative rate of 1,800 NGN/USD. The underlying settlement is quoted USDC, not a fiat bank payout. Show rate source, timestamp, expiry, fees and actual asset; do not use mock FX in live mode. Disclose stablecoin risk.

## Experience
Exact name Nweta, no lowercase or punctuation; tagline above. No green brand palette. Respectful language, no infantilization, no fake claims or guaranteed fraud protection. 48px preferred primary touch targets, visible focus, reduced motion, text resizing, screen reader support. WCAG 2.2 AA target, not certification. Photos in one or two deliberate locations, licensed and dignified.

## Non-goals
Fiat on/off ramps, bank/mobile-money payouts, remittances, savings, merchants, USSD and institutional APIs are future scope. No fictional integrations or dead future-feature navigation. Potential revenue from family safeguards, services and infrastructure is unvalidated; basic accessibility not paywalled.

## Release
Demo is simulated; hackathon-ready means deployed test/demo-fund settlement and circuit evidence; production needs independent audit, recovery, regulatory/privacy, accessibility and operations review. No real funds before approval.
