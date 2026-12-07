# Nweta | X Layer TapeOut Accelerate

**Money on your terms**

Nweta gives a person and an AI agent a shared financial agreement with exact terms: who the agent may pay, for which task, how much in total and per payment, when approval is needed, and until when. TapeOut circuits on X Layer evaluate every payment against those terms. A latching brake stops an agent after one violation. Each decision emits the inputs and state needed to replay it on mainnet.

Judge entry: https://nweta.vercel.app/judge. Evidence with labels: [submission evidence](SUBMISSION-EVIDENCE.md).

## What is live, and what is not

- **Live on mainnet.** Circuits 38–43: 312 NAND and 1 LATCH; the root has eight direct REFs.
  - Six descriptors and NwetaPolicyAccount `0xa10Ee1fDCB412e5e5B65C79644A1FAA248E741e2`.
  - A controlled demonstration of 13 transactions:
    - Claude Code (the agent) accepted the terms, paid 0.03 USDC and bought one 0.01 USDC x402 resource.
    - The owner funded 0.50 and executed the other payments: 0.02, the approved 0.15 (the human approver signed the exact intent through Privy) and 0.01 after the reset.
    - The owner's 0.15 without approval, 0.21 over the cap (latching the brake) and 0.01 while latched were refused on chain. The owner reset the brake; the agent key revoked its own authority.
  - 32 of 32 replayed circuit evaluations match.
- **Live in production.** Sign-in (Privy), Supabase persistence, the hosted read-only MCP server, and the Proof explorer with all 12 indexed events (refreshed every 5 minutes by Supabase Cron).
- **Published on DeWEB.** The Proof laboratory is stored in circuit 43’s container `0x2a9dfb568641B6Ae29957571D4450b2faC0928E9` as 38,521 bytes (SHA-256 `0x844c…fb87`), read back byte for byte. It is bound to `43.2.272.tape` until 2027-12-02, and resolution is verified on chain. The TapeKit gateway serves it at https://43-2-272.tapekit.org/proof and reports it verified against chain; the bare root returns 404 because the file is stored as `/index.html`.
- **Fork-tested only.** x402 cross-challenge replay rejection, interrupted-payment recovery at six points, plus the DeWEB executor’s interruption cases.
- **TapeSend notices.** Seven public notices of historical demonstration events (acceptance, approval required, a verified receipt, brake activation, a refusal while latched, brake reset, revocation) were sent on mainnet from circuit 43's DeWEB container to the agreement's TapeSend inbox. All 7 digests verify, each arrived once, cost 0.000022725 OKB. The hub implementation is an owner-accepted trusted dependency, pinned by address and code hash. They are not current approval requests and carry no authority. See [TAPESEND.md](TAPESEND.md).
- **Voice.** Owner-assisted voice acceptance passed on iPhone in production (record, transcribe, interpret, review).
- **Live now.** Public agreement creation, funding and signed payments on X Layer (owner-approved activation, 7 December 2026). **Paused:** the hosted x402 seller, bound to the revoked demonstration agreement. The agreement is revoked but **not closed**: 0.28 USDC remains until the owner calls `close()` after 2026-12-20 16:00 UTC. TapeSend is live for public notices only; see below.

## Demo video recording plan (under three minutes)

**Setup**
- 1920×1080 screen capture of a desktop browser at 100% zoom, signed in as the demo user.
- Microphone voice-over and no music.
- Burn a label into the corner of every shot: **Mainnet**, **Production**, **Fork** or **Recorded transcript**.
- Record nothing live that spends money; every financial shot shows existing receipts.

**Shot list**

| # | Time | Label | Screen | Voice-over |
| --- | --- | --- | --- | --- |
| 1 | 0:00–0:15 | Production | Landing page, then `/judge` | "Agents are starting to spend money. Nweta lets a person set the terms once, and every payment has to keep them." |
| 2 | 0:15–0:40 | Production | `/judge#demonstration` terms: budget 1.00 USDC, per-payment cap 0.20, approval above 0.10, agent allowance 0.30, 6–20 December 2026 | "The agent has no authority until its own signer accepts this exact terms hash." |
| 3 | 0:40–1:05 | Recorded transcript | `docs/proposal-b-agent/step2-accept.jsonl` and `step4-pay.jsonl` in an editor, then the acceptance and payment receipts on the OKX explorer (Mainnet) | "This is a real Claude Code agent. It could act financially only through five signer tools: no shell or file access. It accepted the terms and paid 0.03 USDC." |
| 4 | 1:05–1:30 | Mainnet | `/proof`: the 0.21 refusal over the cap and the latched brake refusing 0.01 | "Here the owner deliberately tried 0.21, over the 0.20 cap. The circuit refused and the brake latched; even 0.01 was refused until the owner reset it." |
| 5 | 1:30–1:50 | Production | The `/agreements` approval box; the approval receipt | "Larger payments need a person. The approver signed one exact intent, and it could be spent only once." |
| 6 | 1:50–2:10 | Mainnet | The x402 purchase receipt plus `step5-x402-resume.jsonl` | "Agents can buy paid resources by x402. When the seller made it wait for finality, it resumed with the same payment instead of paying twice." |
| 7 | 2:10–2:30 | Mainnet | Terminal: `npx @nweta/cli@0.1.0 verify` on one decision, then `replay-summary.txt` showing 32/32 | "Every decision carries its inputs and state. Anyone can replay it against the live circuits: 32 of 32 evaluations match." |
| 8 | 2:30–2:45 | Mainnet | Terminal: `node protocol/deweb-exec.mjs verify` (38,521 bytes, SHA-256 `0x844c…fb87`, `isLive` true, expiry 2027-12-02), then https://43-2-272.tapekit.org/proof in the browser | "The Proof laboratory itself lives on X Layer: 38,521 bytes in circuit 43’s container, read back byte for byte and bound to 43.2.272.tape for a year." |
| 9 | 2:45–2:58 | Mainnet | `/proof` Notifications: the seven TapeSend notices with "Digest verified", then the explorer ending on "revoked, not closed"; closing card | "The agent revoked its authority; the remaining 0.28 returns to the owner when the term ends. Nweta: money on your terms." |

**After recording**
- Check that every label matches [SUBMISSION-EVIDENCE.md](SUBMISSION-EVIDENCE.md), the cut runs under 3:00, and captions are included.
- Make sure no token, keystore path or wallet secret is on screen.

## Commercial hypothesis

- **People and families:** basic accessible payment review stays free. Optional safeguards, such as approver thresholds and the brake for family members, are a possible paid tier.
- **Developers and agent platforms:** policy agreements as infrastructure, with integration services and later optional designer royalties on reused circuits.
- This is unvalidated; no revenue is claimed.

## Judging criteria

| Criterion | Evidence to show |
| --- | --- |
| User value and commercial potential | Accessible review plus bounded agent delegation; the hypothesis above |
| Innovation | Mutually accepted terms, stateful LATCH protection and exact decision replay |
| Ecosystem integration | Six registered TapeOut circuits on X Layer, evaluated on the same chain as settlement; the Proof laboratory published on DeWEB (`43.2.272.tape`) |
| Product readiness and experience | Live sign-in and persistence, agent acceptance, Proof replay and the judge page |
| Video | The recording plan above, under three minutes, with every shot labelled |

## Final submission answers (the owner submits; not submitted by Claude Code)

- **Project name:** Nweta
- **Tagline:** Money on your terms
- **One-line description:** Shared financial agreements between a person and an AI agent, enforced by TapeOut circuits on X Layer, with every decision independently replayable.
- **Problem:** Agents are being given spending authority with no enforceable boundary. A prompt is not a limit.
- **Solution:** A person sets exact terms (payee, task, budget, per-payment cap, approval threshold, allowance, end date). The agent's own signer must accept the terms hash. TapeOut circuits evaluate every payment on chain; one violation latches a brake until the owner resets it.
- **What was demonstrated on mainnet:** a real agreement account holding real USDC. Claude Code accepted, paid 0.03 and bought a 0.01 x402 resource. The owner executed the approved 0.15 (signed by the human approver through Privy), the over-cap refusal and the brake reset. 0.22 USDC paid, 3 refused, 32 of 32 replayed evaluations match.
- **TapeOut usage:** circuits 38–43 on processor `0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355` (312 NAND, 1 LATCH, a native REF root); the Proof laboratory on DeWEB at `43.2.272.tape`.
- **Current state, stated plainly:** users create, fund and sign their own agreements on mainnet; the workspace quick-pay path is a practice preview; the hosted x402 seller is paused; the agreement is revoked but not closed (0.28 USDC until `close()` after 2026-12-20 16:00 UTC); TapeSend notices are historical and public; the TapeSend hub implementation is trusted by owner decision, not audited; no independent audit.

## Links

| What | Link |
| --- | --- |
| Judge entry | https://nweta.vercel.app/judge |
| Proof explorer | https://nweta.vercel.app/proof |
| Agreement account | https://www.okx.com/web3/explorer/xlayer/address/0xa10Ee1fDCB412e5e5B65C79644A1FAA248E741e2 |
| Receipts (13) | [/judge#demonstration](https://nweta.vercel.app/judge#demonstration) and the [deployment journal](DEPLOYMENT-JOURNAL.md) |
| Claude Code transcripts | https://github.com/ometere123/nweta-/tree/main/docs/proposal-b-agent |
| 32 replay results | https://github.com/ometere123/nweta-/blob/main/docs/proposal-b-agent/replay-summary.txt |
| npm | [policy-sdk](https://www.npmjs.com/package/@nweta/policy-sdk), [cli](https://www.npmjs.com/package/@nweta/cli), [mcp](https://www.npmjs.com/package/@nweta/mcp), [tools](https://www.npmjs.com/package/@nweta/tools), [signer](https://www.npmjs.com/package/@nweta/signer) |
| DeWEB via TapeKit | https://43-2-272.tapekit.org/proof (status: https://43-2-272.tapekit.org/.tape/status) |
| DeWEB record | [deweb-publication.json](deweb-publication.json) |
| Repository | https://github.com/ometere123/nweta- (`main`) |
| TapeSend notices | https://nweta.vercel.app/proof#notices-h and [TAPESEND.md](TAPESEND.md) |
| Evidence | [SUBMISSION-EVIDENCE.md](SUBMISSION-EVIDENCE.md) |

## Screens to record, in order

1. https://nweta.vercel.app, then `/judge` (top callout).
2. `/judge#demonstration`: the terms line and receipts table.
3. GitHub `docs/proposal-b-agent/step2-accept.jsonl` and `step4-pay.jsonl`; then the acceptance receipt on the OKX explorer.
4. `/proof`: the 0.21 refusal and the latched 0.01 refusal.
5. `/agreements` approval box (practice mode) and the approval receipt on the explorer.
6. The x402 receipt `0x280c…18c5` and `step5-x402-resume.jsonl`.
7. Terminal: `npx @nweta/cli@0.1.0 verify` on one decision; `replay-summary.txt` (32/32).
8. https://43-2-272.tapekit.org/proof and `/.tape/status` ("verified against chain").
9. `/proof` → Notifications (seven TapeSend notices, "Digest verified", historical label), then the explorer ending on "revoked, not closed"; closing card.

## Submission checklist

- [ ] Record the video (shot list above), check under 3:00, captions on, no secrets on screen; upload unlisted.
- [ ] Fill in the official form with the answers and links above ([criteria](https://web3.okx.com/xlayer/build-x-series)); deadline 2026-12-07 23:59 UTC.
- [ ] Cite processor, circuits 38–43, account `0xa10E…41e2`, container `0x2a9d…28E9` and `43.2.272.tape`.
- [ ] State the limits listed under "Current state".
- [ ] The owner submits. Claude Code has not submitted anything.

## TapeSend provenance (read-only, 2026-12-07)

- Hub `0xe61A…25ee` reads implementation `0xf6b8…9261` on both `rpc.xlayer.tech` and `xlayerrpc.okx.com` (blocks 77869335 / 77869338).
- It changed at block **76218561** (2026-11-18 07:39:57 UTC) in transaction `0xf6218f8a3817ccb48be761f6030ac0f4f23b9850cb7b620beeb47303d3bc83c5`: `upgradeToAndCall` sent by the hub owner `0x571d447f4f24688eC35Ccf07f1D6993655F6aF15`. Previous implementation: `0xdCC5…F9C6`.
- The official TapeKit `send/module/src/chain.js` and `DeWebPinned.t.sol` still pin only `0xdCC5…F9C6`. Bytecode: 12,700 bytes (accepted) versus 12,890 bytes (observed). No published source or build reproduces the observed implementation, so it is **not reproducible**.
- Fusebox's transaction `0x64f73f00…23e8` (block 77854884) succeeded and was processed by the **observed** implementation. Fusebox does not pin the implementation.
- **Decision (read-only review):** the gate stays. **Superseded 2026-12-07:** the owner accepted the implementation as a trusted dependency; see [TAPESEND.md](TAPESEND.md). Owner-signed TapeSend notifications are technically feasible without transferring circuit 43 or exposing a server key, but would route through unverified code. Expenditure: none incurred; none proposed.
