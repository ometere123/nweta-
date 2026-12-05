# Nweta

**Money on your terms.**

Open programmable financial policy infrastructure for **humans, AI agents and developers**, powered by TapeOut computation and X Layer settlement.

[![Protocol CI](https://github.com/ometere123/nweta-/actions/workflows/protocol-v2.yml/badge.svg?branch=main)](https://github.com/ometere123/nweta-/actions/workflows/protocol-v2.yml)
[![Application CI](https://github.com/ometere123/nweta-/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ometere123/nweta-/actions/workflows/ci.yml)
[![MIT](https://img.shields.io/badge/license-MIT-682B35)](LICENSE)
![Network](https://img.shields.io/badge/target-X%20Layer%20196-682B35)
![Status](https://img.shields.io/badge/status-development%20preview-675C54)

[Quickstart](#quickstart) · [Architecture](#architecture) · [Circuits](#circuit-library) · [Developers](#developer-integrations) · [Evidence](#verification-and-evidence) · [Deployment](#deployment) · [Documentation](#documentation)

<p align="center">
  <img src="frontend/public/images/connection.svg" width="300" alt="Two hands meeting across a shared financial receipt">
  <img src="frontend/public/images/independence.svg" width="300" alt="Editorial illustration of personal financial independence">
</p>

*Original Nweta brand illustrations, not screenshots of a deployed service.*

> **Development preview.** The shared-arithmetic account completed settlement, recovery and historical proof replay on an X Layer mainnet fork. The release remains frozen. Mainnet settlement and public deployment are pending. No independent audit. Do not deposit customer funds.

## Why Nweta

Money should respect the boundaries of the people and applications that control it. Conventional financial interfaces make those boundaries difficult to express. Autonomous software introduces further risks when given unrestricted spending authority.

Nweta addresses both problems using a shared financial policy engine:

| Audience | Value |
| --- | --- |
| Humans | Accessible payments, personal financial boundaries and trusted assistance |
| Agents | Explicit, revocable, task-, recipient-, time- and amount-scoped authority |
| Developers | Reusable financial computation, deterministic simulation and reproducible evidence |

AI interprets intent; it never independently authorizes funds. Solidity authenticates facts and participants, TapeOut evaluates deterministic policy computation, and X Layer enforces settlement.

The original accessibility-first application and the shared policy protocol are maintained together on [main](https://github.com/ometere123/nweta-/tree/main).

## For TapeOut Accelerate judges

| Dimension | Contribution | Evidence / status |
| --- | --- | --- |
| User value | Human financial protection and restricted agent authority | Consumer demo; new account tested |
| Innovation | Numerical policies, LATCH, native REF and exact state replay | [Catalog](protocol/catalog.mjs), [account](contracts/src/NwetaPolicyAccount.sol) |
| Ecosystem | TapeOut computation and X Layer execution | Local tests; live v2 registration pending |
| Developer adoption | SDK, CLI, read-only MCP and reusable policies | [Toolkit](protocol/) |
| Experience | Guided payment demo and no-wallet policy laboratory | Local frontend |
| Commercial potential | Financial policy infrastructure and future optional designer royalties | Hypothesis; no claimed revenue |

Try `/protocol/index.html` for searchable circuit simulations and historical replay, `/agreements` to inspect the configured shared account, and `/` for the consumer demonstration. Local simulations need no wallet or funds. See the [fork results and remaining release gates](docs/RELEASE-CANDIDATE.md) and the [protected API example](docs/X402.md). Public judge URL, video and mainnet settlement receipts remain pending.

## Product modules

| Module | Current implementation |
| --- | --- |
| Nweta Protocol | TAP-02 builder/interpreter, circuit descriptors and selected financial enforcement |
| Nweta Pay | Original guided payment demo, voice/touch, contacts, QR and indicative currency presentation |
| Nweta Agents | Fixed-term account, accepted delegation, restricted execution and revocation; dashboard pending |
| Nweta Agreements | Human-agent terms bound to parties, token, account and configuration; general agreement management pending |
| Nweta Studio | Local simulation laboratory; natural-language and visual policy authoring pending |
| Nweta Library | 24 primitive designs and four tested REF recipes; marketplace pending |
| Nweta Proof | Input/output and prior/next-state events, pinned-block circuit reads, copyable evidence |
| Nweta Developers | Local JS SDK, CLI, MCP, RPC client and deployment planners; packages unpublished |

## Architecture

```mermaid
flowchart TD
    H["Humans"] --> R["Review and scoped authorization"]
    A["Agents"] --> R
    D["Developers · SDK / CLI / MCP"] --> S["Policy templates and simulator"]
    S --> R
    R --> C["Nweta policy account · Solidity"]
    C --> F["Authenticated identities, balances, time, nonce"]
    F --> T["TapeOut · arithmetic, LATCH, REF"]
    T --> C
    C --> X["X Layer · stablecoin settlement"]
    C --> E["Decision evidence · input, prior state, output, next state"]
    E --> P["Nweta Proof · replay"]
    P --> T
    H --> B["Cloudflare Workers"]
    B --> DB[("Supabase PostgreSQL")]
    B --> AI["AI interpretation / indicative FX"]
```

The account derives trusted inputs rather than accepting arbitrary frontend or AI assertions. Selected policies perform substantive numerical computation inside TapeOut. An independent arithmetic/state check fails closed if processor results are inconsistent.

The baseline six-NAND circuit is retained. The new account consumes C03, C04, C06, C08 and R02; other designs are not yet wired into financial execution.

A human principal deploys a fixed-term account with a token, agent, separate approver, recipient, task, allowance and expiry. The agent accepts the terms digest. Approvals bind the exact payment; denial can persist circuit state without transferring funds. The owner or agent can revoke delegation. An explicit owner exit is available after expiry. This is not an audited custody service or a generalized ERC-4337 wallet.

| Layer | Technology |
| --- | --- |
| Frontend | Next.js, React, TypeScript, Viem |
| Hosting | Vercel frontend; Cloudflare Workers API |
| Database | Supabase PostgreSQL, no D1 |
| Authentication | Privy and verified signers |
| Computation | TapeOut TAP-02 |
| Settlement | X Layer, chain ID 196 |
| Contracts | Solidity 0.8.28, Foundry |
| Publication | DeWEB candidate; TapeKit access pending |
| Quality | Node test runner, TypeScript, Playwright, axe-core, Forge, GitHub Actions |

## Circuit library

**16 original + eight alternative generators = 24 distinct primitive netlists.** Four native REF recipes bring the design portfolio to 28. The compositions require actual registered child IDs before final deployment bytes can be produced.

### Originals

| ID | Design | Gates |
| --- | --- | ---: |
| C01 | Authorization | 6 |
| C02 | Transaction cap | 418 |
| C03 | Cumulative budget | 911 |
| C04 | Protected reserve | 911 |
| C05 | Recipient guard | 423 |
| C06 | Approval quorum | 967 |
| C07 | Duplicate guard | 6 |
| C08 | Financial brake | 10 |
| C09 | Cooling-off | 418 |
| C10 | Milestone release | 427 |
| C11 | Agreement lifecycle | 15 |
| C12 | Agent allowance | 913 |
| C13 | Delegation expiry | 836 |
| C14 | Recurring payment | 1,009 |
| C15 | Revenue split | 6,358 |
| C16 | Conditional release | 12 |

### Alternatives

| ID | Design | Gates |
| --- | --- | ---: |
| A01 | Conservative two-bucket rolling budget | 1,419 |
| A02 | Strict recipient guard | 4 |
| A03 | Weighted quorum | 492 |
| A04 | Two-strike brake | 22 |
| A05 | Percentage reserve | 7,141 |
| A06 | Task allowance | 917 |
| A07 | Sequential milestones | 11 |
| A08 | Tiered distribution | 6,846 |

### Native REF compositions

| ID | Recipe | Children |
| --- | --- | --- |
| R01 | Personal protection | C03, C04, C05, C06 |
| R02 | Agent protection | C12, C13, C07, C08 |
| R03 | Financial agreement | C11, C06, C10, C16 |
| R04 | Treasury protection | C03, C04, C06, C15 |

The toolchain implements [TAP-02](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-02.md) NAND, LATCH and REF records and LSB-first packing. Gate counts include LATCH elements. Optimization and live gas measurement remain necessary.

Amounts use uint32 base units (maximum 4,294.967295 for a six-decimal token); time fields are uint32. C15/A05/A08 use binary fractions with denominator 256, not basis points. A01 requires trusted bucket accounting. Milestone and similar external facts require authenticated attestations.

## Quickstart

Git and Node.js 22+ are required. Foundry is required for Solidity tests; Playwright Chromium is required for browser tests.

```bash
git clone -b main https://github.com/ometere123/nweta-.git
cd nweta-
node --test protocol/*.test.mjs
node protocol/cli.mjs list
node protocol/cli.mjs simulate C03 '{"spent":65,"amount":25,"limit":100}'
node protocol/generate.mjs
```

The example evaluates 65 + 25 <= 100 in raw integer units. It produces local packed evidence, not a financial authorization.

### Run the app

```bash
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

| Experience | Local URL |
| --- | --- |
| Consumer demo | http://localhost:3000 |
| Protocol laboratory | http://localhost:3000/protocol/index.html |
| Baseline playground | http://localhost:3000/developers/playground |

Predev/prebuild generate the browser laboratory. Keep `NEXT_PUBLIC_LIVE_ENABLED=false` for the original demo. For the optional Workers API, install dependencies in `backend/`, copy `.dev.vars.example` to `.dev.vars` and run `npm run dev`. The default local API is port 8787. Live credentials are not required for circuit tests.

## Developer integrations

The [SDK](protocol/sdk.mjs) accepts injected public and wallet clients, supports payment simulation and explicit confirmation, and verifies actual decision evidence. Direct Solidity integrations use [PolicyCircuit](contracts/src/PolicyCircuit.sol) and [NwetaPolicyAccount](contracts/src/NwetaPolicyAccount.sol).

```js
import { Nweta } from './protocol/sdk.mjs';

// Supply a configured viem public client and actual event evidence.
const nweta = new Nweta({ publicClient, chainId: 196 });
const proof = await nweta.verifyDecision({
  descriptor, input, prior, next, output, blockNumber
});
console.log(proof.matches);
```

```bash
node protocol/cli.mjs compile C08
node protocol/cli.mjs simulate C08 '{"violation":1,"reset":0}' 0x00
node protocol/mcp.mjs
node protocol/build-web.mjs
```

The MCP server exposes local discovery and simulation, not signing. The package is private and unpublished. The build generates `frontend/public/protocol/index.html` and `deweb/index.html`.

The [RPC client](protocol/rpc.mjs) verifies circuit metadata and exact bytes at a pinned block before eval/step. The [DeWEB helper](protocol/deweb.mjs) prepares unsigned publication chunks and verifies published content. A confirmed opened container is required. Neither DeWEB publication nor TapeKit access is established.

## Verification and evidence

| Check | Result |
| --- | --- |
| Protocol tests | 31 passed |
| Additional primitive evaluations | 1,536 matched mathematical/state references |
| Distinct primitive netlists | 24 |
| REF recipes | Four tested using local fixture references |
| Solidity | 18 passed (11 baseline + seven mock-processor account tests) |
| Application CI | Frontend, backend and contracts passed |

Verified snapshot: [2327c20](https://github.com/ometere123/nweta-/commit/2327c202795fb11c0b2aa7f1325ff7598d0a4026). Both [protocol CI](https://github.com/ometere123/nweta-/actions/runs/47502374334) and [application CI](https://github.com/ometere123/nweta-/actions/runs/47502374302) completed successfully. [Earlier detailed test run](https://github.com/ometere123/nweta-/actions/runs/47500561402).

```bash
node --test protocol/*.test.mjs
node scripts/check-circuit.mjs
(cd contracts && forge test -vv)
(cd backend && npm ci && npm run typecheck && npm test)
(cd frontend && npm ci && npm run typecheck && npm run test:unit && npm run build)
(cd frontend && npx playwright install chromium && npm test)
```

These tests do not establish mainnet execution, independent audit or full SDK/MCP/browser laboratory integration coverage. Original C01 registration was reported successful on an OrderGuard mainnet fork; its fork ID must not be used as a live ID.

## Deployment

| Ecosystem component | Current state |
| --- | --- |
| X Layer | Target chain 196; v2 settlement unverified |
| TapeOut NAND/LATCH | Generated and locally tested |
| TapeOut REF | Tested recipes; live registration pending |
| DeWEB | Build and publication/read-back tooling |
| TapeKit | Access after publication |
| TapeSend, FabX, TapeCode, x402 | Not implemented |

Generate netlists, check actual processor implementations, fee denomination and supply, and rehearse registration on a fork using [the fee planner](scripts/plan-policy-registration.sh). Register children before generating final REF bytes from confirmed receipt IDs. Verify metadata, byte hashes and outputs. Dry-run [DeployPolicy.s.sol](contracts/script/DeployPolicy.s.sol) with verified descriptor and token configuration; use keccak256 netlist hashes, not SHA-256 artifact hashes.

Only broadcast after explicit owner approval of fees and gas. Never commit keys or credentials. Configure hosting and providers only after the correct contract integration is established. The original factory environment is not interchangeable with the new account.

See [protocol runbook](docs/PROTOCOL-V2.md) and [baseline deployment guide](docs/DEPLOYMENT.md).

## Security and limitations

Unaudited contracts: controlled demonstration funds only after explicit approval. Processor implementations are upgradeable; pinning netlists and checking results reduces but does not remove execution or availability risk. Exact evidence is public; never include personal transcripts or unnecessary financial information. The fixed-term account is not generalized agreement/recovery infrastructure. No gas sponsorship, fiat banking, validated revenue, audited custody or published SDK packages are claimed.

Remaining engineering: integrated agent/agreement/Studio interfaces, optimized circuits and gas benchmarks, dedicated SDK/MCP/browser tests, broader fuzz/invariant coverage, general policy activation, TapeSend, x402, FabX/TapeCode and optional designer royalties. Mainnet fork verification of the expanded path and subsequent authorized deployment remain separate gates.

## Repository

```text
nweta-/
├── protocol/           # Compiler, interpreter, catalog, SDK, CLI, MCP, proof tools
├── circuits/           # Original authorization circuit and vectors
├── contracts/          # Vault, descriptors, registry, accounts, scripts, tests
├── frontend/           # Consumer app and generated laboratory
├── backend/            # Cloudflare Workers API
├── supabase/migrations/
├── scripts/            # Verification and fee planning
├── docs/               # Engineering and deployment runbooks
└── .github/workflows/  # Application and protocol CI
```

## Documentation

| Document | Purpose |
| --- | --- |
| [Protocol v2](docs/PROTOCOL-V2.md) | Expanded implementation and limits |
| [Hackathon plan](docs/HACKATHON.md) | Competition priorities |
| [Product](PRODUCT.md) / [Architecture](ARCHITECTURE.md) | Original scope and trust boundaries |
| [Routes](ROUTES.md) / [Circuits](CIRCUITS.md) | Baseline interfaces and authorization |
| [Implementation](IMPLEMENTATION.md) / [Acceptance](ACCEPTANCE.md) | Engineering and release gates |
| [Testing](TESTING.md) / [Status](docs/STATUS.md) | Baseline evidence |
| [Deployment](docs/DEPLOYMENT.md) | Baseline environment configuration |
| [Design system](style.md) | Oxblood, paper and accessible interaction |
| [Agent instructions](AGENTS.md) / [Claude](CLAUDE.md) | Coding guidance |
| [Contributing](CONTRIBUTING.md) / [Security](SECURITY.md) | Contributions and responsible disclosure |
| [Changelog](CHANGELOG.md) | Development history |

Baseline documents predate the protocol pivot. Use the v2 runbook for expanded functionality.

## Contributing and license

Submit focused pull requests with reproducible tests and honest deployment evidence. Report ordinary bugs via [GitHub Issues](https://github.com/ometere123/nweta-/issues); report vulnerabilities according to [SECURITY.md](SECURITY.md). Never publish secrets or personal financial data.

[MIT License](LICENSE) · [Licensing notes](LICENSE.md)

---

**Nweta — Money on your terms.**
