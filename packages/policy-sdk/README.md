# @nweta/policy-sdk

Nweta — Money on your terms. The SDK for programmable financial agreements on X Layer (chain 196),
enforced by TapeOut circuits, for people, autonomous agents and developers.

> Pre-release. Six Nweta circuits are registered on X Layer mainnet (IDs 38–43). The contracts are
> not independently audited. Nothing in this package signs, holds keys for you or moves funds by itself.

```sh
npm install @nweta/policy-sdk     # Node 22+, no runtime dependencies
```

| Import | Purpose |
| --- | --- |
| `@nweta/policy-sdk/catalog` | Policy discovery and compilation: 24 primitives (C01–C16, A01–A08), composite roots, local simulation |
| `@nweta/policy-sdk/netlist` | Netlist encoding and decoding, exact input packing, local evaluation |
| `@nweta/policy-sdk/registered` | The six registered mainnet circuits, pinned by shape and netlist hash; read-only mainnet evaluation |
| `@nweta/policy-sdk/agreement` | Agreement inspection at a pinned block; unsigned agent acceptance; headless acceptance with your viem client |
| `@nweta/policy-sdk/intent` | Exact payment-intent preparation: unsigned `execute(intent)` plus a simulated decision |
| `@nweta/policy-sdk` | `Nweta` scoped-signer class (prepare, confirm, submit with your own wallet client), decision verification, `amountUnits` |
| `@nweta/policy-sdk/rpc` | `TapeRpc`: dependency-free X Layer reads and receipt replay of payment decisions |
| `@nweta/policy-sdk/wallet` | Encrypted Web3 Secret Storage v3 agent keystores (Foundry-compatible) |
| `@nweta/policy-sdk/x402` | x402 discovery, purchase preparation and redemption with Nweta's `nweta-receipt` scheme |

```js
import {evaluateRegistered} from '@nweta/policy-sdk/registered';
import {inspectAgreement} from '@nweta/policy-sdk/agreement';
import {preparePayment} from '@nweta/policy-sdk/intent';

await evaluateRegistered(39, '0x01', '0x00');           // financial brake, read-only mainnet eth_call
const terms = await inspectAgreement('0xAgreement…');  // exact terms at a pinned block
const tx = await preparePayment({account: '0xAgreement…', actor: '0xAgent…', amount: '0.03'});
// Review tx.intent, then sign tx.transaction with the actor's own signer.
```

Amounts are exact micro-USDC (6 decimals); `"0.01"` is `10000`. Agent payments must use the
agreement's accepted `taskScope` and payout recipient. The `nweta-receipt` x402 scheme is Nweta's
own; it is not a standard x402 facilitator scheme.

Related: [`@nweta/cli`](https://www.npmjs.com/package/@nweta/cli), [`@nweta/mcp`](https://www.npmjs.com/package/@nweta/mcp), [`@nweta/tools`](https://www.npmjs.com/package/@nweta/tools). MIT licensed.
