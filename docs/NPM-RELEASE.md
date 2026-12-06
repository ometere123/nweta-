# @nweta npm release 0.1.0 — publication manifest

Status: **built and verified locally; not published.** Publication requires the owner's explicit
approval. Publisher: npm account `converts`, owner of the `@nweta` organisation (checked with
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

`npm audit` in the clean install: the four Nweta packages add no vulnerable dependency (SDK, CLI and
MCP have none). Six high advisories come from the optional peer `@openai/agents` 0.23.1 (the latest
release), which pins `tar` 7.5.22 through `@openai/agents-core`. No fixed `@openai/agents` exists yet.
Users of the OpenAI integration may add `"overrides": {"tar": "^8.1.3"}` after testing. LangGraph users are unaffected.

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
