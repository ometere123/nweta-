# Controlled mainnet deployment journal

Stages 1 and 2 are complete and verified. No other stage is authorized. Each stage requires its own explicit approval. The six C01 NAND from the historical mint remain reserved.

| Field | Status |
| --- | --- |
| Stage | C07 Duplicate Guard and C08 Financial Brake: **executed and verified** |
| Approved ceiling for this stage | **0.00555993820 OKB** (owner, 2026-12-05, at `da58c2c`) |
| Actual native expenditure for this stage | **0.005532761420638071 OKB** |
| Verified deployer balance | **0.002595550766993536 OKB** at block 77,757,115, after Stage 2 |
| Stage transaction hashes and circuit IDs | Below. C07 = **38**, C08 = **39** |
| Descriptors, shared account and container addresses | None |
| Failed mainnet operations for this stage | None. One executor parse failure after a successful broadcast, reconciled without resubmission |
| Inventory | 6 NAND, 0 LATCH |
| Pending | Stage 3 descriptor and account deployment proposal from confirmed IDs 38–43. **Not approved** |
| Funding position | Stage 3 maximum is **0.0010074485 OKB**, covered by the 0.002595550766993536 OKB balance. About 0.002259734610 OKB is expected to remain, and at least 0.001588102266993536 OKB if every row spends its full maximum. No top-up is needed. The USDC float and role-address gas are not included. |

## d8 Stage 2: executed and verified (2026-12-06)

The owner approved the five transactions at `9abd861`, with a 0.03570501705 OKB ceiling (recorded in [stage-two-approval.json](stage-two-approval.json)). The owner signed them through `scripts/execute-stage-two.ps1`.

| Nonce | Operation | Transaction | Block | Gas | Cost (OKB) | Circuit |
| ---: | --- | --- | ---: | ---: | ---: | ---: |
| 5 | Mint 297 NAND | [0xc5a265b7…](https://www.okx.com/web3/explorer/xlayer/tx/0xc5a265b797d5c4e3c26d571569dc40b506f5904e1bb492d94e6e30269842a256) | 77,753,307 | 69,311 | 0.030361386220069311 | — |
| 6 | Register sum block | [0x2d984f98…](https://www.okx.com/web3/explorer/xlayer/tx/0x2d984f982b2e441b3c818694f760b2aae95eb5d72e73d90e9db0ea38634f629f) | 77,753,427 | 535,109 | 0.001310702180535109 | **40** |
| 7 | Register sum wrapper | [0xdef4eec1…](https://www.okx.com/web3/explorer/xlayer/tx/0xdef4eec1499d82e090352245417113231805f47b86e971980036a790dda21819) | 77,753,601 | 422,040 | 0.001308440800422040 | **41** |
| 8 | Register comparator | [0xdd733df6…](https://www.okx.com/web3/explorer/xlayer/tx/0xdd733df6a9388bf1e32cc7a5802abba0170a8a8190fa06d69ff68aca5a2876cc) | 77,754,478 | 651,188 | 0.001313023760651188 | **42** |
| 9 | Register root | [0x6133156f…](https://www.okx.com/web3/explorer/xlayer/tx/0x6133156f5d78abc1be143281cefb4df2644deae7e35c4d0ef58d94e417f25fd5) | 77,754,703 | 690,745 | 0.001313814900690745 | **43** |

**Verified at block 77,757,115** by `protocol/verify-stage-two.mjs` (output in [stage-two-verification.json](stage-two-verification.json)).
- Every transaction field matched the approved record. Every transaction paid 0.020000001 gwei with zero L1 fee.
- All four registrations went to the predicted IDs. Each is owned by the deployer, with exact netlist bytes and dimensions, and on-chain vectors match the REF-resolving reference. The root's 60 vectors include the arithmetic edges and every brake transition.
- The root's REF closure is 39, 40×4, 42×2, 38.
- Inventory is **6 NAND and 0 LATCH**.
- Actual spend was **0.035607367862368393 OKB** against the 0.03570501705 ceiling, exactly the rehearsed expected cost.
- The balance went from 0.038202918629361929 to **0.002595550766993536 OKB**, reconciling exactly with no other deployer transactions in the window.

**Interruption.** After nonce 7 confirmed, a public RPC timeout during the read-only preflight for nonce 8 stopped the executor, and the owner's power then went out. No intent had been journaled for nonce 8. Reconciliation confirmed nonces 5–7, a live and pending nonce of 8, and a counter still predicting 42. The owner reran with `NWETA_RPC_TIMEOUT_MS=180000`, and the executor resumed at nonce 8 without repeating anything.

All six d8 circuits are now registered: **38, 39, 40, 41, 42, 43**.

## d8 Stage 2 proposal (rehearsed; executed above)

Fork rehearsal approval (2026-12-06) covers local rehearsal and read-only verification only. Source: `node protocol/prepare-stage-two.mjs 8591 77747963` on a fresh localhost fork of mainnet block 77,747,963. The record is [xlayer-stage-two.json](xlayer-stage-two.json).

**Read-only mainnet rechecks at that block.**
- Circuits 38 (C07) and 39 (C08) are owned by the deployer, with exact metadata, frozen hashes and all 4 + 8 vectors.
- Processor, factory and transistor code, beacon and implementation hashes are unchanged.
- Fees are unchanged. Inventory is 6 NAND and 0 LATCH. The confirmed and pending nonce is 5.
- The processor counter predicts the next circuit ID is 40.

**Fork-only funding.** The fork alone added 1 OKB to the deployer's balance, because the real 0.008202918629361929 OKB cannot cover Stage 2. This is not a mainnet action.

| Nonce | Operation | Value (OKB) | Estimate | Fork gas | Gas limit | Maximum (OKB) | Fork / predicted ID |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 5 | Mint 297 NAND | 0.03036 | 74,987 | 69,311 | 89,985 | 0.03036449925 | — |
| 6 | Register 116-NAND sum block | 0.0013 | 545,216 | 535,109 | 654,260 | 0.0013327130 | 40 |
| 7 | Register sum wrapper (4 REF to 40) | 0.0013 | 430,381 | 422,040 | 516,458 | 0.0013258229 | 41 |
| 8 | Register 157-NAND comparator | 0.0013 | 663,103 | 651,188 | 795,724 | 0.0013397862 | 42 |
| 9 | Register direct root (REF 39, 40×4, 42×2, 38) | 0.0013 | 703,261 | 690,745 | 843,914 | 0.0013421957 | 43 |

**Fees and totals.**
- Fee caps are 0.05 gwei, with a 1 wei priority fee. L1 and operator fees were zero on every row.
- Protocol value is **0.03556 OKB**.
- Maximum aggregate expenditure is **0.03570501705 OKB**. Expected actual expenditure at the 0.02 gwei base fee is **0.035607367862368393 OKB**.
- Current balance is **0.008202918629361929 OKB**, so the exact additional funding required is **0.027502098420638071 OKB**.
- If you fund exactly that amount, the expected remainder is about **0.000097649 OKB**, which is unused gas headroom.

**Receipt dependency.** The wrapper and root calldata embed IDs 40 and 42, alongside the confirmed 38 and 39. These are predictions, and the fork's own IDs carry no mainnet authority.
- Before each registration, `scripts/execute-stage-two.ps1` requires the processor counter to still predict the row's ID.
- After each registration, it requires the receipt's `TapedOut` ID to equal that prediction.
- Any intervening registration stops the run, and the calldata must then be re-proposed.

**Graph verification on the fork.**
- Root REF order matches the freeze, and every netlist matches its frozen hash, shape and local NAND count.
- Consumption leaves 6 NAND and 0 LATCH.
- 58 root vectors matched the REF-resolving reference evaluator. They included the frozen arithmetic edge cases (2³²−1 overflow and exact limit) and all brake transitions: latch on violation, hold while latched, clear on reset.
- Root `step` gas peaked at 2,595,231, with 13.49% headroom under the 3M evaluator cap. Root `verify()` costs 381,452 gas, under the 2.5M cap.

**Stage 3 economics (fork only; not a proposal).**
- **Rows:** six descriptors from the frozen bytecode (checked by SHA-256 against the freeze), then the shared account with placeholder roles.
- **Gas used per descriptor:** sum block 1,901,755; wrapper 2,099,403; comparator 1,915,025; C07 1,866,204; C08 1,867,562; root 2,385,820. The account used 4,755,038.
- **Cost:** maximum **0.0010074485 OKB**, expected about 0.000335816 OKB.
- **Remaining settlement budget (Stage 2 + 3):** maximum **0.03671246555 OKB**, which needs **0.028509546920638071 OKB** of additional funding. This excludes the USDC float, gas for role and guardian addresses, and any DeWEB publication.

**Final execution safety review (2026-12-06).** CI passed on both workflows at `4532147`. The executor is now `protocol/stage-two.mjs`. `scripts/execute-stage-two.ps1` only invokes it and then the verifier.

- **Binding.** `docs/stage-two-approval.json` must name the approved commit, the record path, the record's SHA-256 and the ceiling.
  - The approved commit must be an ancestor of HEAD.
  - The executor, verifier, circuit builders, RPC reader, freeze, Stage 1 record and Stage 2 record must exist in that commit, be byte-identical to it and be clean in the working copy.
  - Without the approval file, mainnet execution refuses before any network call.
- **Attestation.** Code hashes alone are not enough. The live beacon slot of the processor and transistors must equal the attested beacon, `beacon.implementation()` must equal the attested implementation, and the factory's ERC-1967 implementation slot must equal its attested implementation. Factory registration and the processor–transistor links are also rechecked.
- **Preflight before every step,** including before the mint:
  - confirmed and pending nonce;
  - attestation and fees;
  - frozen netlist hashes, shapes and local NAND counts;
  - C07/C08 ownership, exact bytes and all 12 vectors;
  - expected holdings;
  - the processor counter predicts the next registration's ID;
  - each row's calldata, rebuilt from confirmed IDs, is byte-identical;
  - dependency circuits re-verified;
  - zero L1 and operator fees;
  - base fee + 1 wei within the cap;
  - balance **≥** the remaining maximum (the old strict comparison would have rejected exact funding);
  - estimate within the gas limit.
- **Postcheck after every transaction:**
  - sender, target, calldata, value, nonce, gas limit, fee caps and chain ID;
  - success status;
  - effective gas price within the cap;
  - zero L1 fee;
  - cost within the row's maximum;
  - resulting NAND/LATCH holdings.
  - For registrations, it also checks the `TapedOut` ID, ownership, exact metadata and bytes, and on-chain vectors compared with the REF-resolving reference. For the root, that includes the frozen arithmetic edges and every brake transition. Dependent steps run only after these checks.
- **Journal and recovery.** The journal is JSON lines: `intent` (with block), `submitted`, `confirmed`, `unexpected-id`, `unknown`.
  - Before every step, the executor reconciles every consumed nonce from the chain. A hash missing after broadcast is found by scanning for the owner's nonce from the intent block, never resubmitted.
  - Only one hash may appear in the signer output.
  - Pending mempool transactions block execution.
  - An unexpected circuit ID stops the run. `node protocol/stage-two.mjs regenerate` then writes the remainder from the actual confirmed IDs. It keeps confirmed rows byte-for-byte and inherits every gas limit and fee cap, so the **0.03570501705 OKB ceiling cannot rise**. The remainder is marked as requiring renewed approval.
- **Verifier.** `protocol/verify-stage-two.mjs` rebuilds every row from the chain and checks all of the above. It requires 6 NAND / 0 LATCH and spend within the ceiling. It reconciles the balance across the execution window and fails if any other deployer transaction occurred in that window.
- **Fault-injection tests.** `node protocol/test-stage-two-fork.mjs <port>` ran on a fork of block 77,749,648, and all six checks passed:
  - binding refused a missing approval and an older approval commit;
  - partial execution resumed without repeating the mint;
  - a response dropped after broadcast was recovered by nonce, with no repeated registration;
  - a foreign registration before minting stopped before any spend, and the regenerated remainder completed as IDs 41–44 at the same ceiling;
  - a same-block foreign registration that took ID 40 after preflight stopped, kept the mint and the block registered at 41, refused the stale record, and completed from the regenerated remainder;
  - every scenario passed the verifier.
  - The happy path used exactly the rehearsed gas.
- **Live read-only preflight.** It passed for the mint against mainnet: estimate 75,592 against the 89,985 limit, counter still predicting ID 40. Nothing was signed or journaled.

**Refresh at block 77,737,789.** Chain 196, a 0.01373568005 OKB balance, and a confirmed and pending nonce of 1 all match. Six reserved C01 NAND and zero LATCH remain. Factory, processor, beacon, transistor and implementation code hashes match block 77,702,281. Fees are unchanged: 0.0001 per transistor, 0.00066 per mint and 0.0013 per tape-out. The base fee is 0.02 gwei. L1 and operator fees are zero. The fork rehearsal reproduced the same gas, all 12 C07 and C08 vectors, and the inventory postconditions. All four unsigned transactions (nonces 1–4, calldata, gas limits and fee caps) are byte-identical to the earlier proposal. Only the artifact references changed, to the d8 [release freeze](release-freeze.json). The maximum is unchanged at **0.00555993820 OKB**, leaving at least **0.00817574185 OKB**, or about 0.00820291863 OKB at the sampled price. No top-up is needed.

**Approval (2026-12-05).** The owner approved exactly the four transactions in `docs/xlayer-stage-one.json` at `da58c2ca8d294d8d623caf8fd042f2722e6ae7f7`, with an aggregate ceiling of 0.00555993820 OKB including fees. Signing uses the owner's encrypted keystore, and the owner types the password. Execute with `pwsh scripts/execute-stage-one.ps1`. Before each signature it re-checks the chain, nonce, code and implementation hashes, fees, oracle fees, balance and gas estimate. It appends each hash to `docs/stage-one-submissions.log` before waiting for the receipt, and it checks the receipt and inventory before continuing. Then run `node protocol/verify-stage-one.mjs` for ownership, exact bytes, all 12 vectors, inventory and balance reconciliation. The live dry-run preflight passed at block 77,741,860. A fork replay of the exact payloads at block 77,741,999 passed the verifier with a simulated spend of 0.00552861490 OKB. Those fork circuit IDs are not valid on mainnet.

| Nonce | Operation | Transaction hash | Status |
| ---: | --- | --- | --- |
| 1 | Mint 15 NAND | [0xdde73ad2…081e4b](https://www.okx.com/web3/explorer/xlayer/tx/0xdde73ad24efad1316992025afb593e25735e1e18a2e23c4bcc52c28946081e4b) | Confirmed, block 77,745,727, 69,299 gas, cost 0.002161385980069299 OKB |
| 2 | Mint one LATCH | [0x0af4a898…c10b89e](https://www.okx.com/web3/explorer/xlayer/tx/0x0af4a8988bee55c0c47f37430eadfe18a022e42e95fe7b9862d924b42c10b89e) | Confirmed, block 77,746,990, 86,434 gas, cost 0.000761728680086434 OKB |
| 3 | Register C07 | [0xb95acc36…afd744e](https://www.okx.com/web3/explorer/xlayer/tx/0xb95acc36e1dec73821241e77c49582c8dd9f3dfd4c7527d898ab80c80afd744e) | Confirmed, block 77,747,024, 240,840 gas, cost 0.001304816800240840 OKB. **Circuit ID 38** |
| 4 | Register C08 | [0x573dbd33…dc6a1f](https://www.okx.com/web3/explorer/xlayer/tx/0x573dbd334c8de8e6c886b1385743f3bf7704c17c7a1b742c9d119fa946dc6a1f) | Confirmed, block 77,747,070, 241,498 gas, cost 0.001304829960241498 OKB. **Circuit ID 39** |

**Stage 1 verified (block 77,747,236).** `node protocol/verify-stage-one.mjs` (output in [stage-one-verification.json](stage-one-verification.json)) confirmed every transaction field against the approved record, one `TapedOut` event per registration, deployer ownership of circuits 38 (C07) and 39 (C08), exact netlist hashes and dimensions `(2,1,0,6)` and `(2,1,1,10)`, all 4 + 8 vectors, and a final inventory of 6 NAND and 0 LATCH. All four transactions paid an effective 0.020000001 gwei with zero L1 fee. Actual spend was **0.005532761420638071 OKB** against the 0.00555993820 ceiling. The remaining balance, **0.008202918629361929 OKB**, reconciles exactly with the receipts. Incident: after nonce 1 was broadcast, the executor failed to parse the hash because `cast send --async` printed an extra blank line. No transaction was repeated. Receipt, nonce and inventory were reconciled read-only, the parser was fixed, and the run resumed with `-StartAt 2`, whose preflight requires the live nonce to equal the approved nonce.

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
| Supabase | **Done 2026-12-06** (owner-authorized): migrations 0001–0007 applied to project `nweta`; role restrictions verified (0 of 25 tables exposed to client roles) and replay binding verified (4 challenges, 1 bound). The service-role key stays in Workers secrets. |
| Voice and wallet | Approve the Privy application and intended origins. Verify microphone permission, recognizable speech, reviewed recipient/amount and the intended wallet extension. OPENAI_API_KEY is required for the configured hosted transcription path. Review provider usage charges before enabling it. |
| Hosted x402 | Approve the production seller route and its exact URL, account, actor, recipient, price, bearer secret and confirmation policy. Confirm historical and finalized RPC support and production rate limits. Keep X402_ENABLED=false until verified. |
| Submission | Approve the public judge URL, final receipts, final screenshot set and video. Clearly label all fork and simulation footage. |

Provider plan selection and any paid usage require a separate check before activation. Never store credentials in this journal.

## d8 Stage 3 proposal (rehearsed, unapproved)

Source: `node protocol/prepare-stage-three.mjs 8593 77756398` ([xlayer-stage-three.json](xlayer-stage-three.json)).
- **Read-only mainnet checks at block 77,756,398:** live pointers and code attestation, and circuits 38–43. Each circuit is owned by the deployer, has exact metadata and bytes, and passed its vectors with REF resolution. The next nonce is 10, inventory is 6/0, and the PolicyCircuit and NwetaPolicyAccount creation bytecode match the freeze.
- **Descriptor rows are exact.** Each descriptor's address is predicted from the deployer and nonce, so the wrapper's four children and the root's eight children are bound before deployment. On the fork, every deployment landed at its predicted address, and `verify()` passed on all six. Root `verify()` costs 381,452 gas against the 2.5M cap.

| Nonce | Deployment | Predicted address | Fork gas | Gas limit | Max (OKB) |
| ---: | --- | --- | ---: | ---: | ---: |
| 10 | Descriptor, sum block (40) | 0xDcd780078139f8398ce5E94a917Fc6605f2379A8 | 1,901,755 | 2,282,106 | 0.0001141053 |
| 11 | Descriptor, sum wrapper (41; 4× child 10) | 0x5a714D909521555E2Ee5def06F047419BcBA032a | 2,099,403 | 2,519,284 | 0.0001259642 |
| 12 | Descriptor, comparator (42) | 0x3a8dd616D98Fa39b178703b6201C3bffF264057f | 1,915,025 | 2,298,030 | 0.00011490150 |
| 13 | Descriptor, C07 (38) | 0xA9991C8a732146baaE15Cf6f5431722D8F5C85D0 | 1,866,204 | 2,239,445 | 0.00011197225 |
| 14 | Descriptor, C08 (39) | 0xe0E62cC174aBd823062487f2b7c20Be5F5032c02 | 1,867,562 | 2,241,075 | 0.00011205375 |
| 15 | Descriptor, root (43; children 14, 10×4, 12×2, 13) | 0x27493d5ccb8DE2151E8ae6B4D1233f691D633127 | 2,385,820 | 2,862,984 | 0.0001431492 |
| 16 | Shared account (template) | depends on inputs | 4,755,038 | 5,706,046 | 0.0002853023 |

- **Totals:** maximum **0.0010074485 OKB**, expected about **0.000335816157 OKB**. Fee caps are 0.05 gwei with a 1 wei priority, and L1 and operator fees are zero. The current balance covers it.
- **Account row (template):** it binds `[wrapper, wrapper, comparator, 0x0, root]`, and the fork confirmed it accepted the d8 graph (`modularSum() == true`). Its agent, approver, payout, task hash and the seven uint32 policy terms are owner-supplied, so its calldata must be regenerated and reviewed before approval. Its gas comes from placeholders.
- **Ordering:** any deployer transaction before nonce 10 or out of order invalidates every predicted address, and the proposal must then be regenerated.
- **Not covered:** the USDC float, guardian enrollment, role-address gas and drills remain separate approvals.
## Final Proposals A and B (2026-12-06, unsigned, unapproved)

- Proposal A record: `docs/xlayer-stage-three-account.json`, SHA-256 `ed37de7ef5617db44b2871dc16af31e3057e1bcf57c0d44a8234b2f68d8d9c91`. Seven creations at nonces 10-16. Ceiling 1,007,448,500,000,000 wei (0.0010074485 OKB). Predicted account `0xa10Ee1fDCB412e5e5B65C79644A1FAA248E741e2`, terms hash `0x801c7ab001eb46740b5c07eab48c25f536131221ca3b20ea79618f4847f8901c`.
- Next deployer nonce: 10 (latest = pending at block 77,805,673). Deployer balance 0.002595550767 OKB.
- Fork evidence only: executor and verifier complete on a fork at block 77,805,711; demo rehearsal 21/21 with the real addresses; signer 38/38.
- Proposal B, funding table and ceilings: [FINAL-PROPOSALS.md](FINAL-PROPOSALS.md). No transaction hashes yet: nothing was signed or broadcast.

## Proposal A approved (2026-12-06)

The owner approved Proposal A in chat.

| Item | Approved value |
| --- | --- |
| Chain | X Layer, 196 |
| Commit | `decb9c18002534062805be4936f33593b52000c0` |
| Record | `docs/xlayer-stage-three-account.json` |
| Record SHA-256 | `ed37de7ef5617db44b2871dc16af31e3057e1bcf57c0d44a8234b2f68d8d9c91` |
| Ceiling | 0.0010074485 OKB (1007448500000000 wei) |
| Transactions | 7, nonces 10–16, from `0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710` |

- **Order:** sumBlock (40), sum (41), compare (42), repeat (38), brake (39), root (43), then NwetaPolicyAccount.
- **Approval file:** `docs/stage-three-approval.json`. `checkApproval` passes against it.
- **Command, run by the owner:** `powershell -File scripts/execute-stage-three.ps1 -Record docs/xlayer-stage-three-account.json`. The owner types the passphrase at cast's prompt.
- **Not authorized by this approval:** Proposal B, wallet funding, USDC transfers, npm publication, paid model usage, DeWEB and submission.

### Proposal A attempt 1 stopped before signing (2026-12-06)

- **What happened:** cast 1.7.1 rejected `--account` after `--create`, because `--create` treats every later argument as constructor input. cast exited during argument parsing and never opened the keystore. Nothing was signed or broadcast.
- **Chain check:** deployer nonce 10 on both latest and pending at rpc.xlayer.tech, so nothing is waiting in the mempool either.
- **Journal:** the executor journaled the attempt as `unknown` and stopped. It was resolved with `stage-three.mjs resolve --nonce 10` after the chain check.
- **Fix:** `protocol/stage-three.mjs` `sign()` now puts every option before `--create <bytecode>`. A dry parse with a nonexistent keystore gets past argument parsing.
- **Approval:** `stage-three.mjs` is a bound file, so the approval for `decb9c1` no longer matches. Execution needs the owner's approval of the commit that contains this fix. Every other value is unchanged.

- **Re-approval (2026-12-06):** the owner approved Proposal A at `d782362b6035d13a38898d397e1a7e32fa1506b5` with every other value unchanged. The approval file is updated.

### Proposal A progress and step 7 stop (2026-12-06)

Steps 1–6 are confirmed and verified at their predicted addresses:

| Nonce | Hash |
| --- | --- |
| 10 | `0xb4d6d69fa2ee8ca8ee2dd0559c50cd9d02e69a2da426ae0b89c7f21028c4956c` |
| 11 | `0xc9750be0365bf8e9ff3f1556367bc229e70a28ac261c7d76d503caf81f11f349` |
| 12 | `0xe145a8f352981020970327abc0184414559c9ede4d7622ebbc0953c553e4089a` |
| 13 | `0x3d4af15c54df2b7739b2ec84e9bbb684de7224e60ab66700ad4bfef0f12a3f31` |
| 14 | `0xf5c936c400ecee5b5815ac97ad9c211e666e76e8b6ff470a1353264a887b97aa` |
| 15 | root, block 77,818,988, at `0x27493d5ccb8de2151e8ae6b4d1233f691d633127` |

The two earlier stops were dropped RPC connections while waiting for a receipt. Reconciliation found each transaction mined.

- **Step 7 (account, nonce 16) was not sent.** Its creation data is 52,762 characters, longer than the Windows command-line limit of 32,767, so cast never started. Nonce 16 was unused on latest and pending, and the account had no code. The journal entry was resolved after that check.
- **Fix:** `signCreateByDigest` in `protocol/stage-three.mjs`. cast signs only the 32-byte EIP-1559 hash, at its own keystore prompt. `cast wallet verify` confirms the deployer signed. Node assembles the raw transaction and broadcasts it once. It is used only for creations longer than 30,000 characters.
- **Fork test:** `protocol/test-digest-create-fork.mjs`, 6/6. A signature from another key is refused before broadcast. The broadcast fields equal the record exactly. The same creation simulated from the deployer on mainnet returns runtime code.
- **Approval:** `stage-three.mjs` is a bound file, so step 7 needs the owner's approval at the new commit.

- **Re-approval (2026-12-06):** the owner approved the remaining step at `be79612374b1ec635056d99e79108fa61243905f` with every other value unchanged.

## Proposal A executed and verified (2026-12-06)

All seven transactions were confirmed on X Layer (196) from `0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710`. The verifier result is `complete: true` with no open rows (`docs/stage-three-verification.json`).

| # | Contract | Nonce | Transaction | Block | Address | Gas used | Fee (OKB) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | sumBlock (40) | 10 | `0xb4d6d69fa2ee8ca8ee2dd0559c50cd9d02e69a2da426ae0b89c7f21028c4956c` | 77816610 | `0xdcd780078139f8398ce5e94a917fc6605f2379a8` | 1,901,755 | 0.000038035101901755 |
| 2 | sum (41) | 11 | `0xc9750be0365bf8e9ff3f1556367bc229e70a28ac261c7d76d503caf81f11f349` | 77818138 | `0x5a714d909521555e2ee5def06f047419bcba032a` | 2,099,403 | 0.000041988062099403 |
| 3 | compare (42) | 12 | `0xe145a8f352981020970327abc0184414559c9ede4d7622ebbc0953c553e4089a` | 77818298 | `0x3a8dd616d98fa39b178703b6201c3bfff264057f` | 1,915,025 | 0.000038300501915025 |
| 4 | repeat (38) | 13 | `0x3d4af15c54df2b7739b2ec84e9bbb684de7224e60ab66700ad4bfef0f12a3f31` | 77818379 | `0xa9991c8a732146baae15cf6f5431722d8f5c85d0` | 1,866,204 | 0.000037324081866204 |
| 5 | brake (39) | 14 | `0xf5c936c400ecee5b5815ac97ad9c211e666e76e8b6ff470a1353264a887b97aa` | 77818701 | `0xe0e62cc174abd823062487f2b7c20be5f5032c02` | 1,867,562 | 0.000037351241867562 |
| 6 | root (43) | 15 | `0xe256fe7ce930c60448258857994859a0a7d9a0f07de421881cf0496b0ea5cc15` | 77818988 | `0x27493d5ccb8de2151e8ae6b4d1233f691d633127` | 2,385,820 | 0.000047716402385820 |
| 7 | NwetaPolicyAccount | 16 | `0x7b0d8ccdbc73087840905879cc1840219db83473bb75b75529f9d00e4407d724` | 77819788 | `0xa10ee1fdcb412e5e5b65c79644a1faa248e741e2` | 4,755,698 | 0.000095113964755698 |

**Costs.** Every transaction paid an effective gas price of 20,000,001 wei, and the L1 fee was 0.

- **Total:** 0.000335829356791467 OKB (335,829,356,791,467 wei). That is 33.3 % of the approved 0.0010074485 OKB ceiling.
- **Deployer after Proposal A:** nonce 17, 0.002259721410202069 OKB.

**The account, as read on chain:**

- Terms `0x801c7ab001eb46740b5c07eab48c25f536131221ca3b20ea79618f4847f8901c`, equal to the expected value.
- Roles: owner `0x13f0…3710`, agent `0x3266…79E8`, approver `0xDd23…e641`, payout `0xFd69…9D09`, asset USDC `0xB6CE…3061`.
- taskScope `0xf563…4dcc`.
- Config: budget 1,000,000, cap 200,000, reserve 100,000, threshold 100,000, allowance 300,000. Valid from 1796572800 to 1797782400.
- State: not accepted, not revoked, both brakes released, `modularSum` true.

**Descriptor bindings.** The account's circuit slots are:

| Slot | Descriptor |
| --- | --- |
| 1 | sum (41) |
| 2 | sum (41) |
| 3 | compare (42) |
| 4 | unused (zero) |
| 5 | root (43) |

The root references sumBlock (40), repeat (38) and brake (39). Every descriptor passed `verify()` against the registered circuits at the existing processor `0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355`.

**Stops during the run, none of which spent anything:**

1. cast's argument order. Nothing was signed. Fixed in `d782362`.
2. Two dropped RPC connections while waiting for a receipt. Reconciliation found each transaction mined.
3. The account's creation data exceeded the Windows command-line limit. Nothing was signed. Fixed in `be79612` with digest signing.

Each fix was re-approved by the owner.

## Configuration from receipts (2026-12-06, no funds moved)

- **Official account:** `OFFICIAL_ACCOUNTS` lists `0xa10E…41e2` in both backend and frontend, with deployTx `0x7b0d…d724` and deployer `0x13f0…3710`.
- **Worker:** `INDEXER_START_BLOCK=77819788` and `DECISION_INDEXER_ENABLED=true`. `LIVE_ENABLED` and `X402_ENABLED` stay false, and `/health` shows settlement and x402 disabled.
- **Vercel production:** the shared account and the sum, compare and root descriptor addresses are set, with history from block 77819788.
- **Scheduler.** The Cloudflare account's Workers Free limit of 5 cron triggers is used by other projects. Nweta's rejected Cloudflare cron was removed, and only production was changed; other projects were not touched.
  - Supabase Cron (migration 0009, pg_cron 1.6.4 and pg_net 0.20.4) POSTs `/internal/indexer/run` every five minutes.
  - It authenticates with a new indexing-only token, stored in Supabase Vault (`nweta_indexer_token`) and as the Worker secret `INDEXER_RUN_TOKEN`. It is not the service-role key or the buyer token, and it was never displayed.
  - A database lease (`acquire_indexer_lease`) prevents overlapping runs.
  - The run reuses `runDecisionIndexer` unchanged: 12 confirmations, deployment-block start, 100-block ranges, at most 8 per run, and atomic `commit_decision_range` writes that are idempotent per (chain, tx, log).
  - A sanitized status is public at `/v1/indexer/status`.
- **pg_net grants.**
  - `net` objects are owned by `supabase_admin` and granted to PUBLIC. The project's `postgres` role cannot revoke that grant, which is Supabase's documented arrangement.
  - Mitigations:
    - The `net` schema is not exposed by the Data API. No public function that `anon` can execute references `net` or `vault`.
    - `vault.decrypted_secrets` and the lease and status tables and functions are not accessible to `anon` or `authenticated` (checked with `has_*_privilege`).
    - `cron.job` holds no literal token; the token is read from Vault at run time.
    - The queue holds the header only until pg_net sends it.
    - The token authorizes nothing but a leased, idempotent indexing run.

## Proposal B approved (2026-12-06)

The owner approved the exact reviewed record:

- **Commit and record:** commit `c27c7941b98c57195821e747b1110e13b3b5871b`, record `docs/proposal-b-plan.json`.
- **Hash check:** SHA-256 `fa28b22b3cb4a6bd4207ada34185052660fe06cc228054174b2b944971740402`, verified locally and at the commit.
- **Network and parties:** chain 196, account `0xa10Ee1fDCB412e5e5B65C79644A1FAA248E741e2`, terms `0x801c7ab001eb46740b5c07eab48c25f536131221ca3b20ea79618f4847f8901c`.
- **Gas ceilings:**

  | Role | Ceiling (wei) |
  | --- | --- |
  | Owner | 2,240,265,450,000,000 |
  | Agent | 746,599,400,000,000 |
  | Approver | 3,357,550,000,000 |
  | **Total** | **2,990,222,400,000,000** |

- **Agent session:** the 0.0008 OKB session gas cap is kept, and the stricter role ceiling above is also enforced.
- **Limits:** at most 13 transactions, max fee 0.05 gwei.
- **USDC:** fund the agreement with 0.50. Pay out 0.22 and retain 0.28.
- **Temporary activation:** settlement and hosted x402 are switched on for Proposal B only.
- **Not approved:** any other transaction or payment.

### Funding as observed on chain (pre-execution)

| Participant | OKB (wei) | USDC (micro) | Nonce (latest = pending) | Requirement | Result |
| --- | --- | --- | --- | --- | --- |
| Owner `0x13f0…3710` | 2,759,721,410,202,069 | 586,132 | 17 | ≥ 2,240,265,450,000,000 and 500,000 | met |
| Agent `0x3266…79E8` | 1,000,000,000,000,000 | 0 | 0 | ≥ 746,599,400,000,000 | met |
| Approver `0xDd23…e641` | 1,000,000,000,000,000 | 0 | 0 | ≥ 3,357,550,000,000 | met |
| Payout `0xFd69…9D09` | 35,577,462,717,404,762 | 0 | 32 | — | — |
| Account `0xa10E…41e2` | 0 | 0 | — | — | — |

Network conditions: base fee 0.02 gwei, chain time 1796595218, which is inside the terms window.

### `@nweta/signer@0.1.0` publication (by the owner)

- The registry tarball's SHA-256 is `adfb1e678ffb40e44615e53920a1d2446c526796a2f5cbc0f26f28ff78a1c843`, identical to the reviewed archive.
- shasum `8bae4752707ae1cb679d1b8588aef6a4418cab17`; `latest` resolves to 0.1.0.

## Proposal B executed and verified (2026-12-06)

All 13 approved transactions were confirmed on X Layer (196), and the three read-only checks behaved as recorded. Every transaction paid an effective gas price of 20,000,001 wei, with no L1 or operator fee.

| Step | Actor | Action | Transaction | Block | Result | Fee (wei) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | owner | fund the account with 0.50 USDC | `0x146e140d1852c4c5f145846933199d7541fb1edf8fda59de097ccdb8b9beb827` | 77827484 | account holds 500,000 | 1,243,180,062,159 |
| 2 | agent (Claude Code → signer) | `accept(terms)` | `0xe848731d32e37384798de920582d524ab14afc54ba046b4140caf48e09683b6c` | 77828357 | accepted | 932,580,046,629 |
| 3 | owner | pay 0.02 | `0x17a6753b463ad0b1cec6612acbfd825c0b19b407c5c79dc6b5cc27dcc348757b` | 77828443 | paid, 4 proofs | 123,553,826,177,691 |
| 4 | agent (Claude Code → signer) | pay 0.03 | `0xe5e1d24311869fa1dc8ad46b5fa92e1f418fc74b40eef61112315b1217ee2abb` | 77828492 | paid, 4 proofs | 122,521,806,126,090 |
| 5 | agent (Claude Code → signer) | x402 purchase, 0.01 | `0x280c515276912832a8a31ee79ae7c0cb3216b30f6524b6d769a40058d66b18c5` | 77829063 | paid, 4 proofs; redeemed after finality | 122,648,726,132,436 |
| 6 | read-only | repeat 0.03 by the agent (`pay-tx`), at 23:08 UTC | — | 77829516 | `paidIfExecuted: false` | 0 |
| 7 | agent | a further 0.03 | — | — | signer refused: session total limit | 0 |
| 8 | agent | redirect 0.25 to another address | — | — | no recipient field; refused: per-payment limit | 0 |
| 9 | owner | 0.15 without approval | `0x5c226b940435ffe3df50947c14aaef8f7d42817917facd372a5fa8b475144c91` | 77829814 | refused on chain, 4 proofs | 122,118,686,105,934 |
| 10 | approver (Privy embedded wallet in the app) | `approve(exact intent, owner)` | `0xe4504f36fd13159baed523b387a56b2816a72ea47e8d85099041fe3e3a403752` | 77830264 | `Approved` digest `0x1eabea9d…354b` | 1,126,380,056,319 |
| 11 | owner | the approved 0.15 | `0xb38c56a702adbe778dc34cba997c9b343f1290fc7226ea8b649bb3a4feed4ced` | 77830310 | paid, 4 proofs | 123,079,406,153,970 |
| 12 | owner | 0.21 over the cap | `0xdd8fda38429408ad5118cede4966d691d81acea3d14e8fd7aa953d0f36e0d350` | 77830454 | refused; brake latched | 122,061,666,103,083 |
| 13 | owner | 0.01 while latched | `0x969909c1f8a3eb16ae2b77c5f315ffdb6b8c51a8468acb78af2fa22cc09e4c04` | 77830478 | refused | 122,012,986,100,649 |
| 14 | owner | `resetBrake()` | `0x23543b7f64b0b2a43da3bfe50029f81a680559b7dac9f5c76fc23d93651b3843` | 77830497 | brake released | 923,200,046,160 |
| 15 | owner | 0.01 after the reset | `0xe44ca657e34d9a41ca03eb25cb1721fce69bb0d24adc998623b72711bd7650b0` | 77830522 | paid, 4 proofs | 122,910,746,145,537 |
| 16 | agent (operator `nweta-signer revoke`) | `revoke()` | `0xd31a6012b819a05ef9a6264a5390474cc2684c7a2d14022c4ecb7ed7bec473ec` | 77830575 | revoked | 608,020,030,401 |
| 17 | read-only | an agent payment after revocation (`eth_call`) | — | — | reverts with `0x82b42900` | 0 |

**Fees**

| Role | Spent (wei) | Ceiling (wei) |
| --- | --- | --- |
| Owner | 737,903,696,895,183 | 2,240,265,450,000,000 |
| Agent | 246,711,132,335,556 | 746,599,400,000,000 |
| Approver | 1,126,380,056,319 | 3,357,550,000,000 |
| **Total** | **985,741,209,287,058 (0.000985741 OKB)** | **2,990,222,400,000,000 (33 % used)** |

**Final state**

- **Agreement:** accepted, **revoked**, not closed. Both brakes released; the agent spent 40,000.
- **USDC:** the payout holds **220,000** micro-USDC and the account **280,000**, exactly as expected.
- **Owner:** 0.002021817713306886 OKB, 86,132 micro-USDC, nonce 25.
- **Agent:** 0.000753288867664444 OKB, nonce 4.
- **Approver:** 0.000998873619943681 OKB, nonce 1.

**Replay.** `npx @nweta/cli@0.1.0 verify` on all 8 decision transactions gave 32 of 32 circuit replays matching, with descriptors 41, 41, 42 and 43 on processor `0x57F3…a355` (`docs/proposal-b-agent/replay-summary.txt`).

**Public indexer.** `/v1/proof/decisions` lists all 12 events: accepted, 8 decisions, approved, brakeReset and revoked. They came in through Supabase Cron, and the checkpoint is 35 blocks behind the head.

**Agent evidence.** `docs/proposal-b-agent/*.jsonl` holds the Claude Code stream-json transcripts from model `claude-sonnet-5` on the owner's Claude plan, with no API key. The agent ran headless (`claude -p`) in an isolated folder with `--strict-mcp-config`, so the only MCP server was `@nweta/signer` and its five tools. Financial execution was possible only through those five tools: shell, PowerShell, file read/write/edit, web and sub-agent tools were disabled with `--disallowedTools`. Claude Code's other built-in, non-financial tools stayed available; the step 2 transcript shows the model using `ToolSearch`. No credentials appear in the transcripts.

**x402.**

- **Discovery:** 402 with `PAYMENT-REQUIRED`: scheme `nweta-receipt`, 10,000 micro-USDC to the payout, a challenge, and a 300 s payment window.
- **Payment and finality:** one payment. Redemption was refused until the payment block was finalized: the seller requires finality, and X Layer's finalized head ran roughly 1,300–1,900 blocks behind.
- **Redemption:** `resume_x402_purchase` with the same key redeemed it. It returned the same transaction with `recovered: true`, and the content was delivered.
- **Payment count:** the signer journal shows exactly one x402 payment.
- **Production fix:** the hosted seller's first production call returned 503 because Workers reject `fetch(..., {redirect: 'error'})`. The fix is `redirect: 'manual'` with non-2xx responses refused. It was deployed before any payment.

**Deviations, all within the approved ceilings**

- Owner gas is `min(1.2 × estimate, step limit)` with at least 10 % headroom (accepted by the owner).
- The first agent attempt for step 2 signed nothing, because the MCP server failed to start through `npx`. The server is now run from the registry-installed package.

**Shutdown (after step 17)**

- The signer session was stopped.
- Worker `LIVE_ENABLED` and `X402_ENABLED` are false, and `/health` shows settlement and x402 disabled.
- `/v1/x402/report` returns 404.
- Vercel `NEXT_PUBLIC_LIVE_ENABLED` is false.
- The site describes the agent's authority as revoked and the agreement as open, but not closed.
- The Worker secret `X402_BUYER_TOKEN` and the local token file remain but are unused while x402 is disabled.

### Corrections to the Proposal B record (2026-12-07)

- **Revoked, not closed.** `revoke()` ended the agent's authority (`revoked() == true`). The agreement is **not closed** (`closed() == false`).
  - 280,000 micro-USDC (0.28 USDC) remains in the account.
  - The owner may still pay under the same policy until closure. No further payment is approved.
  - **Closure:** after `terms.ends` (1797782400, 2026-12-20 16:00 UTC; the contract requires block time to be later than `ends`), the owner calls `close()`. It sets `closed` and `revoked`, transfers the whole USDC balance to the owner and emits `Closed(owner, balance)`. Any USDC sent afterwards can be returned with `recoverLateDeposit()`. Each is an owner transaction and needs its own approval. In the app: Agreements → Account funds → Close after expiry, as the owner.
- **Agent environment.** See the corrected "Agent evidence" paragraph above. The model kept Claude Code's built-in, non-financial tools. Its only route to signing was the five signer MCP tools.
- **Replay evidence.** `docs/proposal-b-agent/replay-summary.txt` and `docs/proposal-b-agent/replay/<tx>.json` hold the unedited `@nweta/cli@0.1.0 verify` output for all 8 decisions, 32 of 32 matching.
- **x402 evidence, by kind:**
  - **Live on mainnet (evidence in `step5-*.jsonl` and the signer journal):**
    - discovery (402 and the offer);
    - one payment;
    - the seller refusing redemption before finality;
    - `resume_x402_purchase` with the same key, returning `recovered: true` and delivering the content with no second payment.
  - **Fork-tested only:** cross-challenge and transaction replay rejection, retry with the same challenge and transaction, and interruption at six points (`docs/signer-fork-test.json`, `protocol/x402-hosted.test.mjs`). No live replay-rejection test was run, and none is claimed.

## DeWEB publication: approval (2026-12-07)

The owner approved the revised DeWEB proposal at commit `06909a3ab26b513b7bab4ccb547727080c642d28`. The record is [deweb-approval.json](deweb-approval.json).

| Bound file | SHA-256 |
| --- | --- |
| Proposal | `157119664d462f24c948bbca6533f295800e106008147e0b56ffaae57a752dd7` |
| Rehearsal | `ee1107fac2d359b47670a27abc8101df0945280ba8f9949b619ebbcd1d25bbca` |
| Executor | `68be94170c1a485c429e47d20765c1c5284f67ead454fe5be6efac19c601ce1b` |
| Artifact | `0x844c71c474a762e75b003adde81fef76eda3f6ba9c3379d3dec9b91bcc92fb87` |

| Constraint | Value |
| --- | --- |
| Chain and circuit | Chain 196, circuit 43 |
| Artifact | 38,521 bytes in 4 chunks |
| Transactions | 7 |
| Name and binding | `43.2.272.tape`, 12 months (31,104,000 s) |
| Container fee | 0.08 OKB |
| Maximum total | 80,585,162,650,000,000 wei |
| Maximum fee per gas | 0.05 gwei |
| Binding fee | 0 |

**Execution rules**
- One executor process at a time, with a dry run before each step.
- The owner enters the keystore passphrase at cast's own prompt.
- An ambiguous broadcast is never resent. The dropped-transaction override is used only after explicit reconciliation and the owner's approval.

## DeWEB publication: execution log

| Step | Transaction | Block | Cost (wei) | Check |
| --- | --- | --- | --- | --- |
| 1 `open(processor, 43)` | `0x1caf4ef4da582db7452dea3da6b2f5666fbe5aebbfd6d9e1a93279c8c70378fd` | 77,860,229 | 80,003,344,880,167,244 (0.08 OKB fee + gas) | Success, canonical. `isOpened` and `isOpenedContainer` are true; the token is (196, processor, 43). |
| 2 `putFile` (chunk 0) | `0x4bfac83ca9f7e481cbe26ad45aa305236efee12fd5f02bb27079ff871e222a87` | 77,860,622 | 58,135,502,906,775 | Success, canonical. 1 chunk; bytes 0–11,999 match; declared hash `0x844c…fb87`. |
| 3 `appendChunk(1)` | `0x856f75a0f1461d09214fa56afbf77ec4f8701a107e5995a3fcd5d56994fe7b3d` | 77,862,382 | 55,289,402,764,470 | Success, canonical. 2 chunks; bytes 0–23,999 match. The first broadcast was ambiguous (see below). |
| 4 `appendChunk(2)` | `0x26dfbcdea3ef2ff34500f5c43ea49cfb9700d1948a6d6089a2ad0acfdd8162e8` | 77,864,808 | 55,289,402,764,470 | Success, canonical. 3 chunks; bytes 0–35,999 match. |
| 5 `appendChunk(3)` | `0xfbe83114db9f89a9c9ca712f921b6fcd5b4ded2e76c652752812d3e750159541` | 77,865,163 | 14,205,740,710,287 | Success, canonical. 4 chunks; all 38,521 bytes match; SHA-256 `0x844c…fb87`. |
| 6 `setFallback` | `0x4365abae87ad073b554f8750ab556b370a3c286dc341759c68d41aaf37d3e523` | 77,867,143 | 2,285,000,114,250 | Success, canonical. `fallbackPath` is `/index.html`. |
| 7 `bind(name, container, 12)` | `0xa6d0ed81ec1f80b0bef0df018e76c46089fa5c6adafa7ce9cf3f952bd20dd8d5` | 77,867,756 | 3,716,760,185,838 | Success, canonical. `isLive` is true; `paidUntil` is 1827740792 (2027-12-02 09:46:32 UTC); value 0. |

**Step 3 reconciliation (read-only)**
- After more than 4 minutes, the node returns no receipt and no transaction for the hash.
- The deployer nonce is 27 for both latest and pending.
- `chunksOf` still lists 1 chunk, and the balance is unchanged at 960,337,330,232,867 wei.
- `reconcile`, run without the override, reports: not mined, not in the mempool, nonce unused.
- Not resent. Awaiting the owner's decision on the dropped-transaction override.

**Step 3 resolution.** With the owner's approval, the unbroadcast signature was marked dropped (nonce 27 unused, unknown to the node). The re-signed transaction is byte-identical: the same key and the same fields give the same hash, `0x856f…7b3d`. It mined once.

**Publication result**
- 7 of 7 transactions succeeded and are canonical.
- Total cost: 80,192,266,689,613,334 wei (0.080192266689613334 OKB), against the approved maximum of 80,585,162,650,000,000.
- Deployer afterwards: 829,551,023,693,552 wei, nonce 32.
- `node protocol/deweb-exec.mjs verify` passed. It confirmed every byte, the SHA-256 through `read()`, `isLive`, the fallback, and expiry 2027-12-02 09:46:32 UTC, which is 31,104,000 s after the bind block.
- The bytes read back from mainnet rendered in Chromium.
- No TapeKit browser visit had been confirmed at the time (later confirmed at https://43-2-272.tapekit.org/proof).
- Record: [deweb-publication.json](deweb-publication.json).

## TapeSend notifications: proposal (unsigned)

- Owner trust decision (2026-12-07): hub implementation `0xf6b86f44bd039bacc8d3670971d556202d579261`, code hash `0x3857c713…4b9e`.
- Proposal: 7 public notices from circuit 43's container to the agreement endpoint. Value 0. Maximum 102,020,150,000,000 wei. See [TAPESEND.md](TAPESEND.md) and [tapesend-proposal.json](tapesend-proposal.json).
- Fork rehearsal: 30/30 checks pass ([tapesend-fork-rehearsal.json](tapesend-fork-rehearsal.json)).
- Deployer: 829,551,023,693,552 wei, next nonce 32. No funding needed.
- **Not approved, not signed, not broadcast.**

## TapeSend notifications: execution log

| Step | Transaction | Block | Gas used | Cost (wei) | Check |
| --- | --- | --- | --- | --- | --- |
| 1 Agreement accepted | `0xaac1e5be65ae40e114132c50a80f71bfd4b1803582f8c02f092ec23d4f1bfc22` | 77,874,377 | 190,859 | 3,817,180,190,859 | Success; same block hash on two providers; guard admitted; nonce 32 to 33 |
| 2 Approval required | `0xafaa72efaecd42cf6f660724e163c73edae6b20279a2efff2649c3fb50a5d2ea` | 77,874,613 | 158,080 | 3,161,600,158,080 | Success; same block hash on two providers; guard admitted; nonce 33 to 34 |

**Step 3 unresolved outcome.**
- The executor signed `0xd9dbb3657c48271d1496d2a098935be49e258ce245e98e71fba685aab15a3c47` at nonce 34. Sending it to the local guard failed 13 ms later with "fetch failed".
- Read-only reconciliation:
  - The guard has no record of the request, so it was never admitted or forwarded.
  - `rpc.xlayer.tech`, `xlayer.drpc.org` and `xlayerrpc.okx.com` do not know the hash.
  - Latest and pending nonce are both 34 on two providers.
  - The balance is unchanged at 822,572,243,344,613 wei, and the inbox holds 2 digests.
- Cause: the guard server closed idle keep-alive connections after 5 s, and the executor reused one. The guard now keeps idle connections for 600 s.
- Not resent until the owner approved re-signing at nonce 34.

| Step | Transaction | Block | Gas used | Cost (wei) | Check |
| --- | --- | --- | --- | --- | --- |
| 3 Payment verified | `0xd9dbb3657c48271d1496d2a098935be49e258ce245e98e71fba685aab15a3c47` | 77,874,946 | 158,116 | 3,162,320,158,116 | Same hash as the unbroadcast signature; mined once; nonce 34 to 35 |
| 4 Brake activated | `0x1ab9e0556bd5c7613b34cff357143bb7e6346e58f21ead3e8c2f3cc16644f104` | 77,875,122 | 158,443 | 3,168,860,158,443 | Success; canonical on two providers; nonce 35 to 36 |
| 5 Refusal | `0x09e76e61e8be6dd0f7ea52537d8d6d3560b4bb038a3b944bc935ebd6ecd47cb7` | 77,875,249 | 156,671 | 3,133,420,156,671 | Success; canonical on two providers; nonce 36 to 37 |
| 6 Brake reset | `0xbc140c956950b347f5baa562d0cb73a495de0b63d25222f88fe5868bad147cdf` | 77,875,441 | 156,731 | 3,134,620,156,731 | Success; canonical on two providers; nonce 37 to 38 |
| 7 Revocation | `0x189e4e2c07fc1f6f2f37b3a5aa26ab9227eca1f1fa92029b76c29b69fd1272e5` | 77,875,555 | 157,350 | 3,147,000,157,350 | Success; canonical on two providers; nonce 38 to 39 |

**Result**
- 7 of 7 transactions succeeded. The guard admitted each one after re-checking the implementation.
- Total cost 22,725,001,136,250 wei, against the approved 102,020,150,000,000.
- Deployer afterwards: 806,826,022,557,302 wei, nonce 39.
- `tapesend-exec.mjs verify` passed: 7 digests, each delivered once. A second provider agrees.
- Circuit ownership is unchanged. DeWEB and TapeKit work. Settlement and x402 are disabled.

## Public mainnet activation (owner-approved, 7 December 2026)

The owner explicitly authorised public activation of the reviewed shared-agreement functionality. No contract, circuit, descriptor or authorization logic changed. No transaction was sent and nothing was spent.

**Read-only checks before activation:**
- The chain is 196.
- The asset is USDC (`symbol()` returns `USDC`, 6 decimals) at `0xB6CE…3061`.
- The demonstration account `0xa10E…41e2` returns `sharedArithmetic=true`, `revoked=true` and `closed=false`.
- Its descriptors (sum `0x5a71…032a`, compare `0x3a8d…057f` and root `0x2749…3127`) each return processor `0x57F3…a355` and pass `verify()`.

**Flags changed:**
- Vercel production: `NEXT_PUBLIC_LIVE_ENABLED` changed from false to true.
- Worker production: `LIVE_ENABLED` changed from false to true (Worker version `1b372379-d28d-454b-a8e4-c03a9944702b`).

**Flags unchanged:**
- `NEXT_PUBLIC_LEGACY_VAULT`, `NEXT_PUBLIC_ENABLE_FORK_TESTING` and the shared descriptor and account variables.
- `ACCOUNT_ABSTRACTION_ENABLED` (unset).
- `LEGACY_TRANSFER_INDEXER=false`.
- `X402_ENABLED=false`. The hosted seller is bound to the demonstration agreement, and that agreement's agent authority is revoked, so enabling it would not restore spending authority.

**Health after the change:** `/health` reports `live:true` and settlement `configured`. x402, legacy vault and account abstraction are `disabled`.

**Scope of what is live:**
- Users deploy their own agreement from their own wallet, using the reviewed bytecode and descriptors.
- They fund it, accept, pay, approve, revoke and close it, signing every transaction themselves.
- The workspace quick-pay path derives its live state from `capabilities.legacyVault`, which stays false. That path therefore remains a labelled practice preview.
- Brake reset has no web control. It remains an owner contract call, through the CLI or a wallet.

### Activation acceptance (production, 7 December 2026)

**Deployment:**
- Production serves commit `42c2bd6` (Vercel `nweta-65w5ee44k`, Ready).
- Both CI workflows are green on `65da48a` and `42c2bd6`.

**Browser tests against production** (`PLAYWRIGHT_BASE_URL=https://nweta.vercel.app`; mainnet reads are real and nothing is written):
- 58 passed, 5 skipped and 3 failed on the first run.
- Two of those failures were the agreement test, which still expected the pre-activation state and is now hosted-aware.
- The third was a single overflow frame in the capture test from the floating hero, which is now contained.
- After the fixes, the rerun of the changed specs gave 9 passed and 1 skipped.

**Production checks:**
- `/agreements` shows the live signer picker. This proves `NEXT_PUBLIC_LIVE_ENABLED=true` and the descriptors are in the bundle.
- `/health` reports `live:true`, settlement `configured`, x402, legacy vault and account abstraction `disabled`, and the indexer `configured`.
- `/v1/rates` comes from open-exchange-rates (`live:true`).
- Proof has 12 indexed events. `/v1/x402/report` returns 404, as intended.
- TapeKit `/proof` returns 200, and all five `@nweta` packages are at 0.1.0.
- The TapeSend gate passes, with 12 authenticated events and 7 delivered (`tapesend-prepare.mjs`, read-only).

**Simulation (not broadcast):**
- `eth_estimateGas` of creating an agreement with the interface's exact constructor arguments and the production descriptors succeeds at 4,794,415 gas (about 0.00024 OKB at 0.05 gwei).

No transaction was signed or broadcast, and no OKB or USDC was spent.
