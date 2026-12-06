# nweta-policy-sdk

The Nweta financial policy toolkit: 28 logical policy designs as TapeOut-compatible NAND/LATCH/REF netlists, exact micro-USDC encoding, local simulation, read-only X Layer mainnet evaluation, x402 helpers, a CLI and a stdio MCP server.

> Pre-release. Six Nweta circuits are registered on X Layer mainnet (IDs 38–43). No Nweta agreement account is deployed yet, so nothing in this package settles a payment by itself.

## Install

```sh
npm install nweta-policy-sdk   # Node 22+
```

## CLI

```sh
npx nweta-cli list                                   # 24 primitives (C01–C16, A01–A08)
npx nweta-cli simulate C02 '{"amount":40000000,"cap":50000000}'
npx nweta-cli compile C03 > c03.json                 # netlist and manifest
```

## Library

```js
import {originals, alternatives, simulate} from 'nweta-policy-sdk/catalog';
const cap = originals().find(c => c.id === 'C02');
simulate(cap, {amount: 40_000_000n, cap: 50_000_000n}, '0x'); // amounts are integer micro-USDC
```

Exports: `.` (SDK), `./catalog`, `./netlist`, `./x402`.

## MCP

Local stdio server (simulation, plus optional operator-scoped x402 price discovery):

```sh
claude mcp add nweta -- npx -y -p nweta-policy-sdk node node_modules/nweta-policy-sdk/mcp.mjs
```

Hosted, read-only Streamable HTTP server with live mainnet evaluation:

```sh
claude mcp add --transport http nweta https://nweta-api.delealufejoel.workers.dev/mcp
```

Tools: `list_policies`, `list_registered_circuits`, `simulate_policy`, `evaluate_registered_circuit`, `check_payment_intent`, `inspect_agreement`. None of them signs or moves funds.

## Registered circuits (X Layer, chain 196, processor `0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355`)

| ID | Circuit |
|---|---|
| 38 | Duplicate Guard |
| 39 | Financial Brake (LATCH) |
| 40 | Sum-limit block |
| 41 | Sum-limit wrapper |
| 42 | Comparator |
| 43 | Agreement root (native REF) |

License: MIT.
