# Nweta | X Layer TapeOut Accelerate

**Money on your terms**

Nweta gives a person and an AI agent a shared financial agreement with exact terms: who the agent may pay, for which task, how much in total and per payment, when approval is needed, and until when. TapeOut circuits on X Layer evaluate every payment against those terms. A latching brake stops an agent after one violation. Each decision emits the inputs and state needed to replay it on mainnet.

Judge entry: https://nweta.vercel.app/judge. Evidence with labels: [submission evidence](SUBMISSION-EVIDENCE.md).

## What is live, and what is not

- **Live on mainnet.** Circuits 38–43: 312 NAND and 1 LATCH; the root has eight direct REFs.
  - Six descriptors and NwetaPolicyAccount `0xa10Ee1fDCB412e5e5B65C79644A1FAA248E741e2`.
  - A controlled demonstration of 13 transactions:
    - A Claude Code agent accepted the terms and paid 0.03 and 0.15 USDC (the 0.15 with the approver's Privy approval) plus one 0.01 x402 purchase.
    - Payments of 0.15 without approval, 0.21 over the cap and 0.01 while latched were refused on chain.
    - The brake was reset, and the agent revoked its authority.
  - 32 of 32 replayed circuit evaluations match.
- **Live in production.** Sign-in (Privy), Supabase persistence, the hosted read-only MCP server, and the Proof explorer with all 12 indexed events (refreshed every 5 minutes by Supabase Cron).
- **Published on DeWEB.** The Proof laboratory is stored in circuit 43’s container `0x2a9dfb568641B6Ae29957571D4450b2faC0928E9` as 38,521 bytes (SHA-256 `0x844c…fb87`), read back byte for byte. It is bound to `43.2.272.tape` until 2027-12-02, and resolution is verified on chain. A TapeKit browser visit has not been confirmed.
- **Fork-tested only.** x402 cross-challenge replay rejection, interrupted-payment recovery at six points, plus the DeWEB executor’s interruption cases.
- **Switched off now.** Settlement and x402. The agreement is revoked but **not closed**: 0.28 USDC remains until the owner calls `close()` after 2026-12-20 16:00 UTC. TapeSend is gated.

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
| 2 | 0:15–0:40 | Production | `/agents` terms: payee, task fingerprint, total 0.25, per-payment 0.20, approval above 0.10, expiry | "The agent has no authority until its own signer accepts this exact terms hash." |
| 3 | 0:40–1:05 | Recorded transcript | `docs/proposal-b-agent/step2-accept.jsonl` and `step4-pay.jsonl` in an editor, then the acceptance and payment receipts on the OKX explorer (Mainnet) | "This is a real Claude Code agent. It could act financially only through five signer tools: no shell or file access. It accepted the terms and paid 0.03 USDC." |
| 4 | 1:05–1:30 | Mainnet | `/proof`: the 0.21 refusal over the cap and the latched brake refusing 0.01 | "It tried to pay over its cap. The circuit refused, and the brake latched. Nothing moves until the owner resets it." |
| 5 | 1:30–1:50 | Production | The `/agreements` approval box; the approval receipt | "Larger payments need a person. The approver signed one exact intent, and it could be spent only once." |
| 6 | 1:50–2:10 | Mainnet | The x402 purchase receipt plus `step5-x402-resume.jsonl` | "Agents can buy paid resources by x402. When the seller made it wait for finality, it resumed with the same payment instead of paying twice." |
| 7 | 2:10–2:30 | Mainnet | Terminal: `npx @nweta/cli@0.1.0 verify` on one decision, then `replay-summary.txt` showing 32/32 | "Every decision carries its inputs and state. Anyone can replay it against the live circuits: 32 of 32 evaluations match." |
| 8 | 2:30–2:45 | Mainnet | Terminal: `node protocol/deweb-exec.mjs verify` (38,521 bytes, SHA-256 `0x844c…fb87`, `isLive` true, expiry 2027-12-02), then the page rendered from the bytes read back | "The Proof laboratory itself lives on X Layer: 38,521 bytes in circuit 43’s container, read back byte for byte and bound to 43.2.272.tape for a year." |
| 9 | 2:45–2:58 | Production | Proof explorer with 12 events, ending on "revoked, not closed"; closing card | "The agent revoked its authority; the remaining 0.28 returns to the owner when the term ends. Nweta: money on your terms." |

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

## Submission instructions (the owner submits)

1. **Record the video** from the plan above. Upload it unlisted and check the cut runs under 3:00.
2. **Fill in the official form** ([criteria](https://web3.okx.com/xlayer/build-x-series)):
   - Project: Nweta. Tagline: Money on your terms.
   - Judge URL: https://nweta.vercel.app/judge
   - Repository: the `main` branch at the final commit
   - Video: the link from step 1
   - Evidence: [SUBMISSION-EVIDENCE.md](SUBMISSION-EVIDENCE.md)
3. **Cite the on-chain identifiers:**
   - Processor `0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355`, circuits 38–43
   - Agreement account `0xa10Ee1fDCB412e5e5B65C79644A1FAA248E741e2`
   - DeWEB container `0x2a9dfb568641B6Ae29957571D4450b2faC0928E9` and the name `43.2.272.tape`
4. **State the limits plainly:**
   - Settlement and x402 are switched off after the controlled demonstration.
   - The agreement is revoked but not closed.
   - The TapeKit browser visit is unconfirmed, and TapeSend is gated.
   - There is no independent audit.

## Before submitting

- Record the video from the plan above.
- Attach the judge URL, the repository commit and the [submission evidence](SUBMISSION-EVIDENCE.md).
- DeWEB is published; cite its container, `43.2.272.tape` and the seven transactions in the [deployment journal](DEPLOYMENT-JOURNAL.md).
- The owner submits the entry. It has not been submitted.

[Official judging and submission criteria](https://web3.okx.com/xlayer/build-x-series)
