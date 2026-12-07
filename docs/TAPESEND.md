# TapeSend notifications

Status 2026-12-07: **delivered on mainnet.** The owner approved the seven-notice proposal at `2b40a9e` (record: [tapesend-approval.json](tapesend-approval.json)) and signed each transaction at cast's prompt. A local broadcast guard re-checked the implementation before every broadcast.

| Step | Notice (historical event) | Transaction | Block | Gas | Cost (wei) |
| --- | --- | --- | --- | --- | --- |
| 1 | Agreement accepted | `0xaac1e5be65ae40e114132c50a80f71bfd4b1803582f8c02f092ec23d4f1bfc22` | 77,874,377 | 190,859 | 3,817,180,190,859 |
| 2 | Approval required for 0.15 USDC | `0xafaa72efaecd42cf6f660724e163c73edae6b20279a2efff2649c3fb50a5d2ea` | 77,874,613 | 158,080 | 3,161,600,158,080 |
| 3 | Payment of 0.15 USDC verified | `0xd9dbb3657c48271d1496d2a098935be49e258ce245e98e71fba685aab15a3c47` | 77,874,946 | 158,116 | 3,162,320,158,116 |
| 4 | Refused 0.21 USDC: brake activated | `0x1ab9e0556bd5c7613b34cff357143bb7e6346e58f21ead3e8c2f3cc16644f104` | 77,875,122 | 158,443 | 3,168,860,158,443 |
| 5 | Payment of 0.01 USDC refused | `0x09e76e61e8be6dd0f7ea52537d8d6d3560b4bb038a3b944bc935ebd6ecd47cb7` | 77,875,249 | 156,671 | 3,133,420,156,671 |
| 6 | Financial brake reset | `0xbc140c956950b347f5baa562d0cb73a495de0b63d25222f88fe5868bad147cdf` | 77,875,441 | 156,731 | 3,134,620,156,731 |
| 7 | Agent authority revoked | `0x189e4e2c07fc1f6f2f37b3a5aa26ab9227eca1f1fa92029b76c29b69fd1272e5` | 77,875,555 | 157,350 | 3,147,000,157,350 |

**Totals**
- 22,725,001,136,250 wei (0.00002272500113625 OKB), against the approved 102,020,150,000,000 wei. This equals the deployer's balance change.
- Deployer afterwards: 806,826,022,557,302 wei, nonce 39.

**Checks**
- Every receipt is canonical, with the same block hash on two providers.
- Inbox and outbox 0 → 7. All 7 digests verify on both providers, and each notice arrived exactly once ([tapesend-mainnet-verify.json](tapesend-mainnet-verify.json)).
- Circuits 38–43 are still held by the deployer.
- DeWEB `isLive` is true, and TapeKit still serves `/proof`.
- `/health` shows settlement and x402 false, and `/v1/x402/report` returns 404.

**Step 3 recovery.** The first signature never reached the guard: an idle keep-alive connection was closed, so the broadcast failed with "fetch failed". Read-only reconciliation found it unknown to three providers, nonce 34 unused and the balance unchanged. With the owner's approval it was re-signed at the same nonce, producing the byte-identical hash, which mined once.

These notices are **historical events from the completed demonstration**. They are not current approval requests and not active agent authority.

The original proposal follows.

## Trust decision

On 2026-12-07 the owner accepted the DeWEB hub implementation observed at that time as a trusted external dependency for the hackathon demonstration. That implementation is `0xf6b86f44bd039bacc8d3670971d556202d579261`.

The hub owner `0x571d…aF15` installed it at block 76218561, in transaction `0xf6218f8a…83c5`. It is not listed by the official TapeKit source and has no published reproducible build. This is a trust decision, not an audit.

The pins live in [`frontend/lib/tapesend.ts`](../frontend/lib/tapesend.ts):
- Implementation address.
- Runtime code hash `0x3857c713f83a7659641fffa2e5f10d1e43962954115773d49b01eb815f524b9e`. The same hash was read on `rpc.xlayer.tech`, `xlayerrpc.okx.com` and `xlayer.drpc.org`.

`checkGate()` reads the EIP-1967 slot and the implementation's code two blocks behind the head on two independent operators. TapeSend stays enabled only while both match the pins. Otherwise the executor refuses to sign and the inbox shows "TapeSend is disabled". The fork rehearsal swapped the slot to the previous implementation and confirmed the refusal.

## Design

| Property | How |
| --- | --- |
| Sender | Circuit 43's DeWEB container `0x2a9d…28E9`, already opened during the DeWEB publication. The deployer holds circuit 43 and calls `hub.send(processor, 43, to, 0, payload)` directly. |
| Ownership | No transfer. No Herald-style contract and no server key. Each message is signed by the owner at cast's keystore prompt. |
| Recipient | The agreement account's TAP-10 endpoint: `uint32(0) ‖ uint64(196) ‖ 0xa10E…41e2`. It is a public notice board that anyone can read. The rehearsal checked this encoding against `hub.endpointOf`. |
| Format | TAP-10 public message (`TS`, format 2, kind 0) with §6 content `{"v":1,"kind":"message","subject","body"}`. This is the same format as Fusebox and TapeKit. There is no timestamp, so the same notice always has the same digest. |
| Content | Event kind, the amount already public on chain, the source transaction and block, the agreement address, and a notice key. It contains no payee, agent, terms, names or notes. Every message states that it is a notice, not an authorization. |
| Public vs encrypted | All messages are public. The inbox labels them public and does not display sealed (encrypted, kind 1) messages. |
| Separation | Messaging only. No value is sent. Nothing touches the agreement account, the circuits, settlement or x402. The frozen financial contracts and circuits are unchanged. |
| Source | The indexed mainnet Proof events in [`tapesend-source-events.json`](tapesend-source-events.json). No new financial transactions are created. |
| Duplicates | The hub's inbox stores `keccak256(ref ‖ keccak256(payload))`. A step whose digest is already in the inbox from our container counts as delivered and is never resent, even if the journal is lost. |
| Failure recovery | Before signing, the pending nonce must equal the latest nonce. Every signature uses the latest nonce, so two competing signatures can never both mine. |

## Notifications (the proposal)

Seven messages cover every requested category once. The other four verified receipts are not re-announced.

| Step | Category | Subject | Source event | Payload / calldata bytes | Estimated gas | Gas limit | Maximum (wei) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Agreement | Agreement accepted | `0xe848…` | 462 / 676 | 193,541 | 290,312 | 14,515,600,000,000 |
| 2 | Approval required | Approval required for 0.15 USDC | `0x5c22…` | 513 / 740 | 194,973 | 292,460 | 14,623,000,000,000 |
| 3 | Receipt | Payment of 0.15 USDC verified | `0xb38c…` | 516 / 740 | 195,010 | 292,515 | 14,625,750,000,000 |
| 4 | Brake | Refused 0.21 USDC: financial brake activated | `0xdd8f…` | 543 / 740 | 195,339 | 293,009 | 14,650,450,000,000 |
| 5 | Refusal | Payment of 0.01 USDC refused (brake latched) | `0x9699…` | 463 / 676 | 193,553 | 290,330 | 14,516,500,000,000 |
| 6 | Brake | Financial brake reset | `0x2354…` | 468 / 676 | 193,614 | 290,421 | 14,521,050,000,000 |
| 7 | Agreement | Agent authority revoked | `0xd31a…` | 486 / 708 | 194,237 | 291,356 | 14,567,800,000,000 |

**Unsigned transactions.** The full calldata, payloads and digests are in [`tapesend-proposal.json`](tapesend-proposal.json). Every transaction is from the deployer `0x13f0…3710` to the hub `0xe61A…25ee`, with value 0, `send(address,uint256,bytes32,bytes32,bytes)`, chain 196, type 2, max fee 0.05 gwei and priority 1 wei. The nonces are the next seven from 32, each signed at the latest nonce.

**Ceilings**
- Per step: gas limit × 0.05 gwei, plus the L1 upper bound and the operator fee. The L1 and operator terms both read 0 today.
- Total: **102,020,150,000,000 wei (0.00010202015 OKB)**.
- Expected cost at today's 0.02 gwei base fee is about 0.00003 OKB. On the fork, gas used was 156,671–190,859 per message.

**Funding.** Deployer balance is 829,551,023,693,552 wei (0.00082955 OKB) at nonce 32. That is about 8 times the ceiling. **No funding is required.**

## Fork acceptance

[`tapesend-fork-rehearsal.json`](tapesend-fork-rehearsal.json) records 30 checks, all passing, run against the accepted implementation on a fresh X Layer fork (block 77872305). Circuit 43 was moved to Anvil's test account so the real `cast mktx` signing path ran.

**Sender authorization and hub rules:**
- A non-holder gets `NotHolder`.
- An endpoint with reserved bits set, a zero container or chain id 0 gets `BadEndpoint`.
- An empty payload gets `EmptyPayload`.
- A payload over 16,000 bytes gets `PayloadTooLarge`.
- The endpoint encoding equals `hub.endpointOf(account)`.

**Executor safeguards. It refuses:**
- without an approval record;
- with a modified notification module;
- the fork override against a non-fork RPC;
- an out-of-order step;
- with a changed implementation ("TapeSend disabled").

**Recovery:**
- A signature that was never broadcast is harmless.
- While a broadcast is pending, it refuses the next step and refuses to re-sign.
- After it mines, it refuses a resend.
- With the journal lost, on-chain digests still refuse completed steps.
- It refuses an eighth transaction.

**Delivery:**
- All 7 delivered exactly once; inbox 0 → 7 and outbox 0 → 7.
- Every payload matches its stored digest, and a tampered payload fails.
- The receiving side (`readInbox`, the same code as the production inbox) decoded all 7 subjects.
- Spent 4,559,129,401,221 wei for 6 journaled transactions. The seventh, step 2, was deliberately interrupted before its receipt, so its cost was not journaled.

## Production interface

`/proof` → **Notifications** reads the inbox in the browser directly from two X Layer RPCs, with no backend involved. For each message it shows:
- the sender (`Nweta (circuit 43 container …)`, or "Unrecognized sender");
- the message index, block and UTC time;
- the subject and body as plain text;
- digest verification;
- a link to the message transaction.

It shows a disabled state when the gate fails, and loading, empty and error states. Until the owner sends, it reads "No notifications have been sent yet".

## Mainnet execution (after the owner approves)

1. Commit `docs/tapesend-approval.json` with these fields:
   - `commit`: the reviewed commit;
   - `proposalSha256`, `moduleSha256` and `executorSha256`: the SHA-256 of `docs/tapesend-proposal.json`, `frontend/lib/tapesend.ts` and `protocol/tapesend-exec.mjs` at that commit;
   - `maximumTotalWei` = `102020150000000`.
2. Run `node protocol/tapesend-exec.mjs status`. It should show the gate passing, nonce = pending nonce, and next step 1.
3. For n = 1…7, in order:
   - `node protocol/tapesend-exec.mjs step n --dry-run`, then check the summary;
   - `node protocol/tapesend-exec.mjs step n`, and enter the keystore password at cast's prompt;
   - wait for the result before the next step.
4. If any step reports an unknown outcome, do not sign again. Run `status`: the nonce and the inbox digest decide.
5. Run `node protocol/tapesend-exec.mjs verify`, then open https://nweta.vercel.app/proof#notices-h.

## Automatic delivery (evaluated, not built)

Automatic delivery would need a hot key that can send as circuit 43. The safe pattern is Fusebox's Herald:
- a contract holds the circuit;
- a revocable crier key can only call `send`;
- a cold admin keeps every holder power.

For Nweta this means transferring circuit 43 and its DeWEB container's controller into a new contract. That is a circuit-ownership transfer plus a deployment, so it is out of scope without separate approval. A leaked crier key could only post spam.

The owner-signed path above needs no new contract, no transfer and no server key.

## Automatic delivery: evaluation (2026-12-07)

**Delegation does not exist in the accepted hub.** [tapesend-delegation-fork.json](tapesend-delegation-fork.json) tested this on a fork. Only `ownerOf(43)` may send. All of these are refused with `NotHolder()`:
- an ERC-721 `approve(operator, 43)`;
- `setApprovalForAll(operator)`;
- circuit 43's own ERC-6551 container calling the hub;
- an unrelated address.

Any unattended sender would therefore have to be the deployer key itself, or a new holder of a circuit.

**Automatic preparation is implemented.** `node protocol/tapesend-prepare.mjs` is read-only and runs on mainnet:
1. It discovers events from the Proof indexer.
2. It authenticates each one: both providers must return a successful receipt in the indexed block, with the same block hash and an agreement-account log at the indexed position.
3. It generates notices with the shared encoder.
4. It takes delivery status from the hub inbox digests. That status lives on chain, so an interrupted run loses nothing and duplicates are detected.

Today it reports 12 events authenticated, 7 delivered, 4 prepared but not sent, and 0 duplicates ([tapesend-queue.json](tapesend-queue.json)).

**Automatic on-chain delivery is not built, and that is deliberate.**
- **The broadcast guard** already restricts what can be broadcast to the hub: the `send` method, circuit 43, the agreement endpoint, approved payloads only, value 0, a fee cap and the nonce window. It re-checks the implementation pins before every broadcast. Stopping the guard immediately stops all broadcasts that go through it.
- **The limit:** the guard restricts broadcasts, not signatures.
  - An unattended local relay would have to keep the deployer keystore decrypted in memory for its "session".
  - That key also holds circuits 38–43 and the DeWEB container, and it drives the deployer nonce for every other action.
  - A compromised machine or a prompt-injected AI tool with access to that process could sign anything during the session.
  - A time limit narrows the window but does not change what the key can do.
- **No credentials outside the machine.** Cloudflare, Vercel and Supabase never receive credentials. Preparation needs none.
- **The recommended path** for real automation keeps circuit 43 untouched:
  1. register a separate messaging circuit;
  2. open its container (0.08 OKB);
  3. hand it to a Fusebox-style holder contract whose revocable "crier" key can only call `send`, with a cold admin keeping every holder power.

  A leaked crier key then costs spam, not circuits. This needs a circuit registration, a paid container and a contract deployment, so it needs separate approval. None of it was done.
