# @nweta npm release 0.1.0 — publication manifest

Status: **published 2026-12-06** by the owner (account `converts`, passkey web authentication), from the exact archives below. The archives were rebuilt immediately before publication and all four SHA-256 hashes matched this manifest.

| Package | Registry |
| --- | --- |
| `@nweta/policy-sdk@0.1.0` | https://www.npmjs.com/package/@nweta/policy-sdk |
| `@nweta/cli@0.1.0` | https://www.npmjs.com/package/@nweta/cli |
| `@nweta/mcp@0.1.0` | https://www.npmjs.com/package/@nweta/mcp |
| `@nweta/tools@0.1.0` | https://www.npmjs.com/package/@nweta/tools |

Registry verification: for each package, the registry's `dist.shasum` (SHA-1) and `dist.integrity` (SHA-512) were compared with the local reviewed archive, and both matched. `latest` is 0.1.0.

npm's staged-publishing flow first showed a public `0.0.0-stage` placeholder for `@nweta/policy-sdk` while 0.1.0 was processing. That placeholder holds no code, and 0.1.0 is the `latest` tag.

**Published-package acceptance (2026-12-06):** I ran `npm install --prefer-online` of all four packages from registry.npmjs.org in a clean directory, together with the documented framework peers, then ran `node scripts/test-packages.mjs <dir>`. All 19 checks passed:

- SDK imports, simulation, payment encoding and mainnet evaluation of circuit 39.
- Strict NodeNext type-check.
- CLI: `circuits`, `list`, `simulate`, `wallet create`, `wallet address`, `balance`, `gas-plan`, `inspect`.
- MCP: initialize, 8 tools, mainnet evaluation and argument rejection.
- Deterministic OpenAI Agents SDK and LangGraph tests.

No provenance attestation: the packages were published from a local machine, not a CI OIDC publisher.

## Published: `@nweta/signer@0.1.0` (2026-12-06, by the owner)

Verified after publication:

- **Tarball:** https://registry.npmjs.org/@nweta/signer/-/signer-0.1.0.tgz. Its SHA-256 `adfb1e678ffb40e44615e53920a1d2446c526796a2f5cbc0f26f28ff78a1c843` is identical to the reviewed archive.
- **Registry metadata:** shasum `8bae4752707ae1cb679d1b8588aef6a4418cab17`. `latest` is 0.1.0.
- **Clean install:** `npm i @nweta/signer@0.1.0` installs it. Its MCP `tools/list` returns exactly `signer_status`, `accept_agreement`, `pay_agreement_recipient`, `buy_x402_resource` and `resume_x402_purchase`.
- **No session running:** every tool refuses with "No signer session is running".

The four original packages are unchanged.

### Release record as reviewed

This is a new package. It does not change the published 0.1.0 packages.

| Archive | Files | Size | SHA-256 |
| --- | --- | --- | --- |
| `nweta-signer-0.1.0.tgz` | 9 | 20,590 B | `adfb1e678ffb40e44615e53920a1d2446c526796a2f5cbc0f26f28ff78a1c843` |

The earlier hash `0726129f…5491` is withdrawn and is no longer a basis for approval. The sources changed in the execution-gate corrections.

- **Contents:** `index.mjs`, `daemon.mjs`, `client.mjs`, `mcp.mjs`, `cli.mjs` (bin `nweta-signer`), `types/index.d.mts`, README, LICENSE and package.json. Tests are excluded.
- **Dependencies:** `@nweta/policy-sdk` 0.1.0 (published) and `viem` ^2.38.0.
- **Security review (internal, not an audit):**
  - The key exists only in the operator process, after a hidden TTY prompt. It is never accepted from arguments, the environment or MCP.
  - The session listens only on 127.0.0.1, behind a random bearer token in a file only your user can read. Requests with a browser `Origin` are refused.
  - It signs only `accept(pinnedTerms)`, `execute(intent to payout, taskScope)`, `revoke()` (operator CLI only) and the exact x402 attribution message.
  - Before every signature it re-reads on-chain state and simulates the transaction. It enforces the agreement and session limits, then decodes its own signed transaction.
  - It journals every request. It serialises requests and supports idempotency keys. An ambiguous broadcast locks the session.
- **Acceptance:**
  - Fork test 59/59 (`docs/signer-fork-test.json`). It covers fee bounds, signed-type checks, exclusive sessions, verified ACLs, operator-only routes, journal tampering, x402 interruption at six points with no repayment, and stop while busy.
  - Clean install of the rebuilt tarball with the published SDK: 19 exports import, and the `mcp` bin lists exactly 5 tools.
  - Claude Code `claude mcp list` reports Connected.
- **Publish after approval:**

  ```powershell
  node scripts/build-packages.mjs
cd packages/signer; npm pack --pack-destination "$env:TEMP\nweta-pack4"; cd ../..
(Get-FileHash "$env:TEMP\nweta-pack4\nweta-signer-0.1.0.tgz").Hash   # must equal ADFB1E67…C843
npm publish "$env:TEMP\nweta-pack4\nweta-signer-0.1.0.tgz" --access public
  ```

  Publish only if the hash matches. After publication: `npm view @nweta/signer@0.1.0 dist`, then a clean `npm install @nweta/signer@0.1.0` and its MCP `tools/list`.

Original approval note follows. Publication required the owner's explicit approval. Publisher: npm account `converts`, owner of the `@nweta` organisation (checked with
`npm whoami` and `npm org ls nweta` on 2026-12-06). All four names returned 404, so they are available.

## Packages

| Package | Version | Binary | Runtime dependencies | Archive | Files | Size | SHA-256 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `@nweta/policy-sdk` | 0.1.0 | — | none | `nweta-policy-sdk-0.1.0.tgz` | 26 | 26,638 B | `2d1cfe3746725ee58dd77fbd0fd1a939e26da4c29902b045d9161ea5c5ed55c7` |
| `@nweta/cli` | 0.1.0 | `nweta` | `@nweta/policy-sdk` 0.1.0 | `nweta-cli-0.1.0.tgz` | 4 | 5,062 B | `9eec3e466e7a00fb049549ada9a5cc5f388671a1ea6f666e90ca8e24ff149493` |
| `@nweta/mcp` | 0.1.0 | `nweta-mcp` | `@nweta/policy-sdk` 0.1.0 | `nweta-mcp-0.1.0.tgz` | 4 | 4,439 B | `90a59e701f4ce12a9d3467962052a3eb127f092fdb0396e31c7afb00179f44cd` |
| `@nweta/tools` | 0.1.0 | — | `@modelcontextprotocol/sdk` ^1.32.2; optional peers `@openai/agents`, `@langchain/langgraph`, `@langchain/core`, `zod` | `nweta-tools-0.1.0.tgz` | 12 | 6,075 B | `956978d2cc036cd88bc3819f8fdde605d51de08b1c74ce75f3a2d550d41311a9` |

Hashes are of the archives produced by `npm pack` from the commit that adds this file. Rebuild
and re-pack before publishing, and compare: any difference means the sources changed and need review.

## Archive contents (inspected)

- **policy-sdk:** `agreement, catalog, intent, netlist, numeric-profiles, registered, rpc, sdk, wallet, x402, x402-hosted` (`.mjs`), `types/*.d.mts` (12), README, LICENSE, package.json.
- **cli:** `cli.mjs`, README, LICENSE, package.json.
- **mcp:** `mcp.mjs`, README, LICENSE, package.json.
- **tools:** `index.mjs`, `openai.mjs`, `langgraph.mjs`, `examples/` (3), `types/*.d.mts` (3), README, LICENSE, package.json.

Excluded by `files` allowlists: deployment executors, Stage 2/3 scripts, journals, keystores,
rehearsal fixtures, `.env*`, tests. A pattern scan of the extracted archives found no private keys,
tokens or credentials; the only 64-hex strings are public netlist hashes, event topics and the
secp256k1 order. `sdk.mjs` and `rpc.mjs` are checked against `docs/release-freeze.json` on every build.

## Verification performed (local tarballs, clean directory, Node 22, Windows)

`node scripts/test-packages.mjs <dir>` — **all checks passed**:
all 11 SDK entry points import; local simulation; exact `execute()` encoding; read-only mainnet
evaluation of circuit 39; TypeScript declarations type-check under NodeNext with `strict` and
`skipLibCheck: false`; `nweta circuits | list | simulate | wallet create | wallet address | balance |
gas-plan | inspect` (refuses a non-agreement contract); `nweta-mcp` initialize (2025-06-18), 8 tools,
mainnet evaluation, rejection of unexpected arguments; `@nweta/tools` deterministic OpenAI Agents SDK
and LangGraph tests against the hosted MCP server (scripted model and deterministic graph, no paid inference).

Claude Code 2.1.221: `claude mcp add` with the installed `@nweta/mcp` (stdio) and with the hosted
server (`--transport http`) both reported **Connected** in `claude mcp list`; the entries were removed
afterwards. A headless tool call through `claude -p` was not run because the CLI on this machine is not logged in.

## Supply chain

**Default install.** A fresh `npm install @nweta/tools` installs only `@modelcontextprotocol/sdk`. It does not install `@openai/agents`, `tar` or LangGraph, because those peers are optional. `npm audit` reports 0 vulnerabilities. The SDK, CLI and MCP packages have no runtime dependencies beyond the SDK.

**Affected optional integration: `@nweta/tools/openai`.**

- **Cause:** it needs `@openai/agents` 0.23.1, the latest release, which installs `@openai/agents-core` 0.23.1. That package pins `tar` 7.5.22.
- **Severity:** npm audit marks all six affected packages high. They are `@nweta/tools`, `@openai/agents`, `@openai/agents-core`, `@openai/agents-openai`, `@openai/agents-realtime` and `tar`.
- **Advisories:** 21 GitHub advisories against `tar` below 8.0.0 (one is below 8.0.2), including:
  - GHSA-25mm-r35j-6hgm
  - GHSA-mhqm-9wj8-w7r4
  - GHSA-jmj2-9c5q-vw73
  - GHSA-hqgx-p3r3-2cfg
  - GHSA-gvrf-jx37-rjv5
  - GHSA-6wwr-g865-f46r
  - GHSA-4pf9-5fpx-xmr6
  - GHSA-3wwj-8j6r-q339
  - GHSA-98v3-7xjr-fg83
  - GHSA-wpwg-r92p-fjjh
  - GHSA-rgjp-p5j7-w36x
  - GHSA-qv2w-fc3h-pm27
  - GHSA-p96f-8xj2-g85p
  - GHSA-mpg7-vg3p-wc3m
  - GHSA-ffhw-4r4q-5cwv
  - GHSA-7c32-79xj-j3jp
  - GHSA-72fp-85cc-g945
  - GHSA-ph3c-p786-j4rp
  - GHSA-xm6h-2993-3ch9
  - GHSA-9hmx-4f52-v64x
  - GHSA-9239-v992-p74f
- **Upstream fix:** none. No `@openai/agents` release with a fixed `tar` exists yet.
- **Where `tar` is used:** only `@openai/agents-core` `dist/sandbox/sandboxes/docker.mjs` imports it (`Header`, `Pax`), for the Agents SDK's Docker sandbox. Nweta's integration does not use that sandbox.

**Tested mitigation.** Add `"overrides": {"tar": "^8.1.3"}` and install `@nweta/policy-sdk`, `@nweta/tools`, `@openai/agents@0.23.1` and `zod@4` in a clean project. Results:

- `npm ls tar` reports `tar@8.1.3 overridden`, and `npm audit` reports 0 vulnerabilities.
- `examples/openai-agent.mjs` passes all three cases: the allowed payment is handed to the signer, and the over-cap and wrong-recipient cases are refused.
- `@openai/agents-core/sandbox` imports, and `tar` 8 still exports `Header` and `Pax`.

Not tested: actually running the Agents SDK Docker sandbox under `tar` 8. Use that override only if you don't use the Docker sandbox, or after testing it yourself.

Until upstream fixes this, treat `@nweta/tools/openai` as suitable for policy-checked prototypes, not for unrestricted production financial execution. The LangGraph integration and the default install are unaffected.

Provenance: npm provenance needs a supported CI publisher (GitHub Actions OIDC). Local publication
from the owner's machine cannot attach provenance; that is stated rather than claimed.

## Publication commands (owner approval required)

```powershell
node scripts/build-packages.mjs
cd packages/policy-sdk; npm publish --access public; cd ../..
cd packages/cli;        npm publish --access public; cd ../..
cd packages/mcp;        npm publish --access public; cd ../..
cd packages/tools;      npm publish --access public; cd ../..
```

The SDK goes first because the CLI and MCP depend on it. After publication: `npm view @nweta/<name>`,
then `npm install @nweta/policy-sdk @nweta/cli @nweta/mcp @nweta/tools` in a fresh directory and
`node scripts/test-packages.mjs <dir>`; only then update the website, README and judge page with registry links.
