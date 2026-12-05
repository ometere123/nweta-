# Controlled mainnet deployment journal

The only authorization currently in effect is read-only preparation. Each stage requires its own explicit approval. The six C01 NAND from the historical mint remain reserved.

| Field | Status |
| --- | --- |
| Stage | C07 Duplicate Guard and C08 Financial Brake proposal ready for approval |
| Approved ceiling for this stage | None |
| Proposed ceiling | **0.00555993820 OKB** |
| Actual native expenditure for this stage | 0 OKB |
| Verified deployer balance | **0.01373568005 OKB** at block 77,726,791 |
| Expected remaining balance | Approximately **0.00820291863 OKB** at sampled gas price. At least **0.00817574185 OKB** under the proposal's caps and fee assumptions. |
| Stage transaction hashes and circuit IDs | None |
| Descriptors, shared account and container addresses | None |
| Failed mainnet operations for this stage | None |
| Previous verified transaction | C01 NAND mint only, recorded in [mainnet manifest](xlayer-mainnet.json) |
| Pending | Stage 1 owner approval, followed by a fresh preflight |
| Next funding requirement | None for Stage 1. Stage 2 protocol value is 0.06626 OKB. Its top-up depends on confirmed Stage 1 spend and freshly estimated gas. |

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

Pooled acquisition of 632 NAND and one LATCH plus all five tape-outs costs **0.07112 OKB** before gas at current fees. Phasing produces **0.07178 OKB** before gas because it needs one additional NAND mint call and its **0.00066 OKB** protocol fee. After confirmed Stage 1, mint only **617 NAND** for Stage 2, and no additional LATCH. Its protocol-only shortfall against the Stage 1 minimum remaining balance is **0.05808425815 OKB**, before Stage 2 gas. This is not a funding request.

**Candidate Stage 2 (not proposed).** If the owner selects the 312-NAND `d8` graph from the [optimization review](OPTIMIZATION-REVIEW.md), Stage 1 stays unchanged. Stage 2 would mint **297 NAND** and no LATCH. It would then register the 8-bit sum block, the sum wrapper bound to that block's confirmed ID, the comparator, and the direct root bound to all confirmed child IDs. Protocol value would be **0.03556 OKB** before gas, against 0.06626 OKB for flat. The protocol-only shortfall against Stage 1's minimum remaining balance would be 0.02738425815 OKB. This is a planning figure, not a ceiling or a funding request. A Stage 2 proposal needs a fresh-fork rehearsal from the verified Stage 1 IDs and its own approval.

## Execution checkpoints

Before signing any approved operation, check chain ID, sender, nonce, target, calldata and fee limits against the reviewed unsigned record. Re-read both fee-oracle outputs, require the approved ceiling to cover them, and check that the pending nonce matches the next operation. After submission, write the transaction hash to this journal before waiting for the receipt. Record gas used, effective execution price, L1 and operator fees, native value and cumulative spend. Stop on a failed receipt, fee increase, implementation change, nonce conflict or incorrect state.

If reconnecting after an interrupted submission, reconcile the pending and latest nonces, known hashes and expected token or circuit state. A missing response is not evidence of failure. Never repeat an operation whose outcome is unknown, or recreate already-minted inventory.

After Stage 1, verify each receipt for NFT ownership, exact netlist bytes, shape, and all expected evaluation vectors. Keep both live circuit IDs unset until independently verified. Then compute the residual NAND purchase and the comparator and sum-limit registrations. Build the native REF using the actual child IDs, verify the graph, rehearse the resulting calldata on a fresh fork, and report a separate maximum and funding shortfall.

The five descriptors and account use the accepted source and bytecode. Derive constructor arguments from verified mainnet receipts before preparing a deployment. Confirm agent, approver, payout, independent guardian and recovery replacement addresses, roles and native gas balances before deploying or funding. Protected settlement, mature exit and lost-owner drills require separate approval and a separately approved USDC float. Plan around the actual 24-hour guardian delay and agreement expiry.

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
