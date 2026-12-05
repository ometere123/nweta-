# Controlled mainnet deployment journal

The only authorization currently in effect is read-only preparation. Each stage requires its own explicit approval. The six C01 NAND from the historical mint remain reserved.

| Field | Status |
| --- | --- |
| Stage | C07 Duplicate Guard and C08 Financial Brake proposal ready for approval. It serves the selected d8 release and the flat fallback. |
| Approved ceiling for this stage | None |
| Proposed ceiling | **0.00555993820 OKB** |
| Actual native expenditure for this stage | 0 OKB |
| Verified deployer balance | **0.01373568005 OKB** at block 77,737,789, unchanged since block 77,726,791 |
| Expected remaining balance | Approximately **0.00820291863 OKB** at sampled gas price. At least **0.00817574185 OKB** under the proposal's caps and fee assumptions. |
| Stage transaction hashes and circuit IDs | None |
| Descriptors, shared account and container addresses | None |
| Failed mainnet operations for this stage | None |
| Previous verified transaction | C01 NAND mint only, recorded in [mainnet manifest](xlayer-mainnet.json) |
| Pending | Owner approval of the refreshed Stage 1 below, followed by a fresh preflight immediately before signing |
| Next funding requirement | None for Stage 1. The d8 Stage 2 protocol value is 0.03556 OKB. Its top-up depends on confirmed Stage 1 spend and freshly estimated gas. |

**Refresh at block 77,737,789.** Chain 196, a 0.01373568005 OKB balance, and a confirmed and pending nonce of 1 all match. Six reserved C01 NAND and zero LATCH remain. Factory, processor, beacon, transistor and implementation code hashes match block 77,702,281. Fees are unchanged: 0.0001 per transistor, 0.00066 per mint and 0.0013 per tape-out. The base fee is 0.02 gwei. L1 and operator fees are zero. The fork rehearsal reproduced the same gas, all 12 C07 and C08 vectors, and the inventory postconditions. All four unsigned transactions (nonces 1–4, calldata, gas limits and fee caps) are byte-identical to the earlier proposal. Only the artifact references changed, to the d8 [release freeze](release-freeze.json). The maximum is unchanged at **0.00555993820 OKB**, leaving at least **0.00817574185 OKB**, or about 0.00820291863 OKB at the sampled price. No top-up is needed.

**Approval (2026-12-05).** The owner approved exactly the four transactions in `docs/xlayer-stage-one.json` at `da58c2ca8d294d8d623caf8fd042f2722e6ae7f7`, with an aggregate ceiling of 0.00555993820 OKB including fees. Signing uses the owner's encrypted keystore, and the owner types the password. Execute with `pwsh scripts/execute-stage-one.ps1`. Before each signature it re-checks the chain, nonce, code and implementation hashes, fees, oracle fees, balance and gas estimate. It appends each hash to `docs/stage-one-submissions.log` before waiting for the receipt, and it checks the receipt and inventory before continuing. Then run `node protocol/verify-stage-one.mjs` for ownership, exact bytes, all 12 vectors, inventory and balance reconciliation. The live dry-run preflight passed at block 77,741,860. A fork replay of the exact payloads at block 77,741,999 passed the verifier with a simulated spend of 0.00552861490 OKB. Those fork circuit IDs are not valid on mainnet.

| Nonce | Operation | Transaction hash | Status |
| ---: | --- | --- | --- |
| 1 | Mint 15 NAND | — | Not yet submitted |
| 2 | Mint one LATCH | — | Not yet submitted |
| 3 | Register C07 | — | Not yet submitted |
| 4 | Register C08 | — | Not yet submitted |

## Stage 1 unsigned record

[Exact unsigned transactions and artifact hashes](xlayer-stage-one.json) contain the chain ID, sender, targets, nonces, calldata, gas fields, event topics and implementation hashes. The localhost rehearsal reused the pinned mainnet sender balance with no top-up. The proposed EIP-1559 cap is **0.05 gwei** with a **1 wei** priority cap. All four L1 and operator fee readings were zero. Any nonzero readings invalidate this proposal pending review.

| Nonce | Operation | Native value | Fork gas used | Gas limit | Maximum OKB |
| ---: | --- | ---: | ---: | ---: | ---: |
| 1 | Mint 15 NAND | 0.00216 | 69,299 | 89,970 | 0.00216449850 |
| 2 | Mint one LATCH | 0.00076 | 86,434 | 110,859 | 0.00076554295 |
| 3 | Register C07 | 0.00130 | 240,840 | 295,643 | 0.00131478215 |
| 4 | Register C08 | 0.00130 | 241,498 | 302,292 | 0.00131511460 |

Mint receipts must increase holdings to 21 NAND and one LATCH. Verify each `TapedOut` event, NFT ownership and exact bytes. C07 shape is `(2,1,0,6)` with four vectors. C08 shape is `(2,1,1,10)` with eight input/state vectors. Final inventory must be six NAND and zero LATCH. These postconditions passed locally. The observed counter of 37 at the pinned block was informational. Only verified mainnet receipts can identify new circuits.

The processor, factory and transistor code hashes, pointers and implementation hashes matched the accepted fork block 77,702,281. Some additional unrelated OrderGuard circuits were present. A refreshed 36-circuit scan found no exact match for any flagship primitive. The accepted circuit template and bytecode regenerated without differences. Both accepted documentation-checkpoint CI workflows passed.

**Selected release: d8.** After a verified Stage 1, Stage 2 mints **297 NAND** and no LATCH. It registers, in order, the 8-bit sum block, the sum wrapper bound to the confirmed block ID, the comparator, and the direct root bound to the confirmed brake, block, comparator and duplicate-guard IDs. Protocol value is **0.03556 OKB** before gas. The protocol-only shortfall against the Stage 1 minimum remaining balance is **0.02738425815 OKB** before Stage 2 gas. Phasing costs one extra 0.00066 OKB mint fee compared with pooling. That fee is already included because Stage 1 makes its own mint. This is not a funding request. The Stage 2 ceiling must be rehearsed on a fresh fork from the verified Stage 1 IDs.

*Fallback (flat), historical planning only:* Stage 2 would mint 617 NAND and register three circuits, for 0.06626 OKB of protocol value and a 0.05808425815 OKB protocol-only shortfall.

## Execution checkpoints

Before signing any approved operation, check chain ID, sender, nonce, target, calldata and fee limits against the reviewed unsigned record. Re-read both fee-oracle outputs, require the approved ceiling to cover them, and check that the pending nonce matches the next operation. After submission, write the transaction hash to this journal before waiting for the receipt. Record gas used, effective execution price, L1 and operator fees, native value and cumulative spend. Stop on a failed receipt, fee increase, implementation change, nonce conflict or incorrect state.

If reconnecting after an interrupted submission, reconcile the pending and latest nonces, known hashes and expected token or circuit state. A missing response is not evidence of failure. Never repeat an operation whose outcome is unknown, or recreate already-minted inventory.

After Stage 1, verify each receipt for NFT ownership, exact netlist bytes, shape, and all expected evaluation vectors. Keep both live circuit IDs unset until independently verified. Then compute the residual NAND purchase and the comparator and sum-limit registrations. Build the native REF using the actual child IDs, verify the graph, rehearse the resulting calldata on a fresh fork, and report a separate maximum and funding shortfall.

The six d8 descriptors and the shared account use the frozen source and bytecode in [release-freeze.json](release-freeze.json). Deploy descriptors in order: the sum block (no children), the sum wrapper (four block references), the comparator, C07, C08, and the root (eight references: brake, four blocks, two comparators, duplicate guard). Then deploy the account with `[wrapper, wrapper, comparator, 0x0, root]`. Derive every constructor argument from verified mainnet receipts. Before deploying or funding, confirm the agent, approver, payout, independent guardian and recovery-replacement addresses, roles, recovery enrollment and native gas balances. The account must not receive USDC until its runtime bytecode, descriptor graph and attestation are verified. Protected settlement, matured exit and lost-owner drills require separate approval and a separately approved USDC float. Plan around the actual 24-hour guardian delay and agreement expiry. Recovery evidence from the fork is not live evidence.

Keep Vercel and Workers financial execution disabled pending relevant on-chain verification. Public hosting, Privy application configuration, Supabase migrations and hosted x402 require separate activation approval. Verify microphone and browser-wallet behavior with the intended devices. Use one optional flagship container for DeWEB only after confirmed root ownership and a separately reviewed budget. Treat the TapeSend implementation mismatch as a separate gate.

## Later activation inputs

| Component | Owner-supplied configuration and separate action |
| --- | --- |
| Vercel preview | Approve project and domain access. Set NEXT_PUBLIC_API_URL, NEXT_PUBLIC_PRIVY_APP_ID, NEXT_PUBLIC_XLAYER_RPC_URL, chain ID 196 and verified USDC and account/descriptor addresses when applicable. Keep NEXT_PUBLIC_LIVE_ENABLED=false during preview. |
| Workers API | Approve project access and set canonical ALLOWED_ORIGIN, verified X Layer RPC and chain settings, and server-only Privy and Supabase service credentials. Keep LIVE_ENABLED=false pending review. |
| Supabase | Approve the database target and application of migrations 0001–0004. Keep the service-role key in Workers secrets. Verify role restrictions and replay binding after migration. |
| Voice and wallet | Approve the Privy application and intended origins. Verify microphone permission, recognizable speech, reviewed recipient/amount and the intended wallet extension. OPENAI_API_KEY is required for the configured hosted transcription path. Review provider usage charges before enabling it. |
| Hosted x402 | Approve the production seller route and its exact URL, account, actor, recipient, price, bearer secret and confirmation policy. Confirm historical and finalized RPC support and production rate limits. Keep X402_ENABLED=false until verified. |
| Submission | Approve the public judge URL, final receipts, final screenshot set and video. Clearly label all fork and simulation footage. |

Provider plan selection and any paid usage require a separate check before activation. Never store credentials in this journal.
