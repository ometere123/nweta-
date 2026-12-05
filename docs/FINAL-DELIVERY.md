# Nweta final delivery

Nweta provides shared programmable financial policy and agreement infrastructure for humans, agents and developers. Pay is the consumer application. Protocol, Agents, Agreements, Studio, Library, Proof and Developers share the same policy and evidence model.

| Area | Current evidence and remaining work |
| --- | --- |
| Consolidation | Staged the complete tree from `5b7ead1` on `main` before updating references and delivery notes. |
| Circuits | 24 primitives and four REF recipes in source. Mainnet registration, independent certificates and on-chain gas benchmarks for the flagship portfolio are pending. |
| Agreements and Agents | Fixed-term shared account and scoped delegation exist in Solidity. Unified onboarding and a permitted and denied real payment are pending. |
| Pay and Studio | Existing Pay flow and local policy laboratory remain available. Shared agreement and authoring interfaces need integration. |
| Library and Proof | Local catalog and pinned-block tooling exist. Judge-facing historical decision replay and live evidence are pending. |
| Developers | Local SDK, CLI and read-only MCP exist. Typed packaging, broader interoperability tests and publication are pending. |
| Ecosystem | DeWEB publication planning and read-back code exist. Live DeWEB, TapeKit, TapeSend, FabX, TapeCode and x402 evidence is pending. |
| Deployment | C01 passed on a fork. Mainnet OrderGuard reports six NAND held by the deployer and its circuit counter remains 34 at the latest check. A mainnet C01 receipt has yet to be verified. Expanded registration and deployment need their own owner approval. |
| Security | Builder-controlled demonstration accounts only. Upgradeable processor dependencies and outage behavior require explicit review. Independent audit and customer custody remain outside the demonstration. |

The official deadline is December 7, 2026 at 23:59 UTC. The event requests a submission form with project access details and recommends a video under three minutes. [Official event rules](https://web3.okx.com/xlayer/build-x-series)

## Mainnet evidence

The approved C01 NAND mint succeeded at block `77691017`. Its receipt shows six NAND minted and 86,399 gas at 0.05 gwei, with zero L1 fee. Native value plus execution gas was 0.00126431995 OKB. C01 tape-out and protected settlement still require verified receipts. [Mint transaction](https://www.okx.com/web3/explorer/xlayer/tx/0x51dba331c3ea3e7cf7a66ab2d480acc370b3a28e34191e1cf9cac30b853531f4)

## Compiler measurements

Generation against the pre-consolidation branch and the optimized builder counted 30,492 and 15,213 primitive gates respectively. The flagship C03 budget and C04 reserve dropped from 911 to 515 gates each, C06 quorum from 967 to 375, C12 allowance from 913 to 517 and C13 expiry from 836 to 420. C01 retains the exact approved six-gate bytes. These measurements are generator gate counts. Registration and execution gas for the optimized portfolio require chain-fork measurements.

The current flagship needs seven primitive publications and one R02 publication. The compiler counts 2,367 top-level NAND gates and one LATCH across the eight publications. With six NAND already held, pooling the mint into one call per transistor type yields 0.24782 OKB in protocol payments at the observed OrderGuard rates, before gas. This is a preliminary budget and exceeds the last verified deployer balance. Real child IDs determine the REF bytes.

## Contract review

An accepted agent can currently latch the shared brake by submitting an out-of-scope intent. The owner can reset it, but an accepted agent may repeat the denial until revoked. Any USDC balance above the supported uint32 input range also stops payment evaluation. The descriptor caps evaluator gas, while metadata verification and recursive descriptor traversal need separate resource bounds. Account settlement and closure now require exact debit and credit deltas. A regression test confirms that a token reporting success without moving funds rolls back the decision.

## Local verification

- Backend TypeScript and eight tests passed. Frontend TypeScript, two unit tests, production build and eight Playwright tests passed.
- The optimized catalog passed 31 protocol tests. A separate exhaustive four-bit arithmetic regression passed all 256 pairs. The original C01 checker passed all 16 cases.
- Foundry passed 19 tests, including the false-settlement regression.
- OrderGuard registration on the fork used 8,891,054 execution gas across two mints and eight tape-outs. The synthetic wallet paid 0.24852 OKB in protocol values before gas. Five native R02 input/state cases and three numeric cases matched the expected outputs. Fork IDs and receipts are local evidence.
