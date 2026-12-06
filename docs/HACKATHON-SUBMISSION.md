# Nweta | X Layer TapeOut Accelerate

**Money on your terms**

Nweta gives a person and an AI agent a shared financial agreement with exact terms: who the agent may pay, for which task, how much in total and per payment, when approval is needed, and until when. TapeOut circuits on X Layer evaluate every payment against those terms. A latching brake stops an agent after one violation. Each decision emits the inputs and state needed to replay it on mainnet.

Judge entry: https://nweta.vercel.app/judge. Evidence with labels: [submission evidence](SUBMISSION-EVIDENCE.md).

## What is live, and what is not

- **Live on mainnet:** the complete agreement circuit graph, circuits 38–43 (312 NAND, 1 LATCH, root with eight direct REFs). Anyone can evaluate them read-only from the Proof page.
- **Live in production:** sign-in (Privy), saved preferences, contacts and drafts in Supabase with per-user isolation, and a hosted read-only MCP server for agents.
- **Fork-rehearsed:** the full 21-step agreement, agent acceptance, and the Stage 3 deployment of six descriptors plus the policy account.
- **Not live:** the policy account is not deployed and settlement is switched off. No real payment appears in the demo.

## Video script (under three minutes)

Label every shot on screen as **Mainnet**, **Production**, **Fork** or **Simulation**.

| Time | Shot | Say |
| --- | --- | --- |
| 0:00–0:20 | Landing page, then `/judge` | "Agents are starting to spend money. Nweta lets a person set the terms once, and every payment has to keep them." |
| 0:20–0:50 | `/agents`, then `/agents/accept` reading the fork account (**Fork**) | "The agent sees the exact terms: who it may pay, the task fingerprint, its allowance and expiry. It has no authority until its own signer accepts this exact terms hash. Headless agents do the same from the CLI." |
| 0:50–1:30 | Proof page evaluating circuit 43 (**Mainnet**): an allowed payment, then amount 100001 refused | "These are live TapeOut circuits on X Layer. The root combines eight circuits: budget, cap, allowance, time window, duplicate guard and the brake." |
| 1:30–1:55 | Brake demo: one violation latches circuit 39, and the next payment is refused (**Mainnet** read-only) | "One violation latches the brake. Even if the agent keeps trying, nothing moves until the owner releases it." |
| 1:55–2:20 | Fork replay table: 9 fork decisions matching mainnet circuit 43 (**Fork → Mainnet**) | "Every decision emits its inputs and state. Anyone can replay it against the live circuit and get the same answer." |
| 2:20–2:40 | Sign in and save preferences, then the developer page with MCP and SDK (**Production**) | "People use it by voice or touch; developers and agents connect through the SDK, CLI or the hosted MCP server." |
| 2:40–2:55 | Closing card | "Settlement goes live after the policy account is deployed with the owner's approval. Nweta: money on your terms." |

## Commercial hypothesis

- **People and families:** basic accessible payment review stays free. Optional safeguards, such as approver thresholds and the brake for family members, are a possible paid tier.
- **Developers and agent platforms:** policy agreements as infrastructure, with integration services and later optional designer royalties on reused circuits.
- This is unvalidated; no revenue is claimed.

## Judging criteria

| Criterion | Evidence to show |
| --- | --- |
| User value and commercial potential | Accessible review plus bounded agent delegation; the hypothesis above |
| Innovation | Mutually accepted terms, stateful LATCH protection and exact decision replay |
| Ecosystem integration | Six registered TapeOut circuits on X Layer evaluated on the same chain as settlement |
| Product readiness and experience | Live sign-in and persistence, agent acceptance, Proof replay and the judge page |
| Video | The script above, under three minutes, with every shot labelled |

## Before submitting

- Record the video from the script; keep fork shots labelled.
- Attach the judge URL, repository commit and [submission evidence](SUBMISSION-EVIDENCE.md).
- If the owner approves Stage 3 before submission: add the descriptor and account addresses and a builder-controlled payment receipt from the [deployment journal](DEPLOYMENT-JOURNAL.md). Otherwise state plainly that settlement is not yet deployed.

[Official judging and submission criteria](https://web3.okx.com/xlayer/build-x-series)
