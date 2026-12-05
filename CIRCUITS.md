# Nweta — TapeOut specification

C01 retains its exact original bytes. The complete portfolio lives in `protocol/catalog.mjs` and includes 24 primitive definitions and four native REF recipes. Use receipt-derived child IDs and verified metadata when generating deployment bytes. See [Protocol v2](docs/PROTOCOL-V2.md).

TapeOut participates in actual protected execution. Solidity authenticates, derives trusted facts and enforces result; AI never authorizes. Playground simulation is not on-chain evidence.

## Authorization v1
Four inputs, one output, zero state, six NAND gates. AUTH AND LIMIT AND (NOT REQUIRED OR APPROVED). Inputs index 0..3 correspond to signal 2..5.

| Gate | Inputs | Output signal | Meaning |
| --- | --- | --- | --- |
| 1 | 5,5 | 6 | NOT APPROVED |
| 2 | 4,6 | 7 | NOT (REQUIRED AND NOT APPROVED) |
| 3 | 2,3 | 8 | NOT (AUTH AND LIMIT) |
| 4 | 8,8 | 9 | AUTH AND LIMIT |
| 5 | 7,9 | 10 | NOT (approval condition AND valid payment) |
| 6 | 10,10 | 11 | Authorized |

TAP-02 NAND record: opcode 00, two big-endian u24 indices. Netlist:
```text
0x00000005000005000000040000060000000200000300000008000008000000070000090000000a00000a
```
Least-significant-bit-first input packing. Output 0x01 for 0x03, 0x0b, 0x0f; otherwise 0x00.

Source [authorization.json](circuits/authorization.json), [adapter](contracts/src/TapeOutAdapter.sol), [TAP-02](https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-02.md).
```bash
node scripts/check-circuit.mjs
(cd contracts && forge test -vv)
```
All 16 local vectors and mock contract tests passed previously. TAP-02 draft's live evidence is network-specific; validate X Layer implementation and ABI independently.

## Enforcement
Current adapter reads circuitInfo, netlist, eval, checks shape/netlist, validates all 16 vectors at construction and output on execution. Keep real processor call; no local fallback for payment. Verify chain, deployed processor code, circuit ID and proxy/beacon assumptions. Processor error/mismatch fails closed. Recovery/migration path needs separate review, never unrestricted transfer.

## Completion
Versioned reusable authorization/trusted-recipient/approval conditions; consider numeric comparison or composed REF circuits if meaningful and verified. Pin processor/ID/hash/dimensions/chain/version; bound netlist and REF depth. Derive inputs on-chain, not client flags. Benchmark actual gas; no unverified security/cost claims.

## Deployment evidence (owner authorization required)
Verify official registry/ABI, exact fees and transistor requirements; encrypted test deployer; tape out exact bytes; record emitted ID; read metadata and 16 vectors at recorded block; deploy adapter/account; verify successful, rejected and trusted-approved test payments; publish real explorer evidence. Never invent addresses or hashes.
