# @nweta/mcp

A local stdio [Model Context Protocol](https://modelcontextprotocol.io) server for Nweta. Every tool
is read-only or prepares an unsigned transaction: it never signs, never holds a key and never sends.

```sh
claude mcp add nweta -- npx -y @nweta/mcp        # Claude Code, local stdio
```

Or connect to the hosted server (Streamable HTTP), which offers the same read-only discovery and
evaluation plus `check_payment_intent`:

```sh
claude mcp add --transport http nweta-hosted https://nweta-api.delealufejoel.workers.dev/mcp
```

| Tool | What it does |
| --- | --- |
| `list_policies`, `inspect_circuit`, `simulate_policy` | Local policy designs, netlists and simulation |
| `list_registered_circuits`, `evaluate_registered_circuit` | The six mainnet circuits (38–43), identity-checked, read-only `eth_call` |
| `inspect_agreement` | Exact agreement terms and state at a pinned block |
| `prepare_payment` | Unsigned exact payment for the owner or agent, with the simulated decision |
| `verify_decision` | Replay a payment decision from its X Layer receipt |
| `inspect_purchase` | Price of an operator-configured x402 resource (only when configured) |

Environment: `NWETA_RPC_URL`; for `inspect_purchase`, `NWETA_X402_RESOURCE`, `NWETA_X402_RECIPIENT`,
`NWETA_X402_MAX_AMOUNT` and the secret `NWETA_X402_BUYER_TOKEN` (keep it out of shared config).
MIT licensed.
