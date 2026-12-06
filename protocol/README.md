# Nweta protocol sources

This folder holds the reviewed sources (circuit catalog, netlist encoder, SDK, X Layer RPC client,
agreement and intent helpers, encrypted wallet, x402, CLI and local MCP server) plus the
rehearsal, deployment and verification scripts. It is not published itself.

The npm packages are assembled from these sources by `node scripts/build-packages.mjs`:

| Package | Contents |
| --- | --- |
| `@nweta/policy-sdk` | The SDK modules, byte-for-byte (including the frozen `sdk.mjs` and `rpc.mjs`), with TypeScript declarations |
| `@nweta/cli` | `cli.mjs` as the `nweta` command |
| `@nweta/mcp` | `mcp.mjs` as the `nweta-mcp` stdio server |
| `@nweta/tools` | OpenAI Agents SDK and LangGraph integrations (`packages/tools`) |

Deployment executors, journals, keystores and rehearsal scripts never enter a package. See
[docs/NPM-RELEASE.md](../docs/NPM-RELEASE.md) for the archive manifest and publication status.

```sh
node protocol/cli.mjs list                 # run the CLI from the repository
node --test protocol/*.test.mjs            # unit tests
node scripts/build-packages.mjs            # assemble packages/*
node scripts/test-packages.mjs <dir>       # clean-install acceptance test in <dir>
```
