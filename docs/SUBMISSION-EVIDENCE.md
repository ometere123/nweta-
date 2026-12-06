# Submission evidence

Status as of 2026-12-07. Each row says how it was evidenced:

- **Mainnet:** a read or receipt from X Layer, chain 196.
- **Production:** the hosted services.
- **Fork:** an isolated local Anvil fork of X Layer.
- **Deterministic:** a fixture or simulated component.

Nothing here claims an audit or accessibility conformance.

## Live on X Layer mainnet

| Item | Evidence |
| --- | --- |
| TapeOut processor | `0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355`, registered by the official factory |
| Agreement circuit graph | Circuits 38 (C07, duplicate guard), 39 (C08 brake, a LATCH), 40 (sum block), 41 (sum), 42 (comparator) and 43 (root). The root has eight direct REFs: 312 NAND and 1 LATCH. See [Stage 2 verification](stage-two-verification.json). |
| Descriptors and account (Proposal A) | Seven transactions from the deployer: sumBlock `0xdcd7…f79a8`, sum `0x5a71…032a`, compare `0x3a8d…057f`, repeat `0xa999…85d0`, brake `0xe0e6…2c02` and root `0x2749…3127`. NwetaPolicyAccount `0xa10Ee1fDCB412e5e5B65C79644A1FAA248E741e2` was created at block 77819788. Total fees 0.000335829 OKB. See the [verification](stage-three-verification.json) and the [deployment journal](DEPLOYMENT-JOURNAL.md). |
| Controlled financial demonstration (Proposal B) | 13 transactions and 3 read-only checks. The payout received 0.22 USDC. Payments of 0.15 without approval, 0.21 over the cap and 0.01 while latched were refused on chain. The approver's single Privy approval was spent exactly once. The brake was reset, and the agent revoked its authority. Total fees 0.000985741 OKB. The receipts table is in the [deployment journal](DEPLOYMENT-JOURNAL.md). |
| Independent replay | All 8 decisions were replayed with `npx @nweta/cli@0.1.0 verify`. **32 of 32** circuit evaluations match. See the [summary](proposal-b-agent/replay-summary.txt) and the [unedited outputs](proposal-b-agent/replay/). |
| Actual model-driven agent | Claude Code ran headless (`claude-sonnet-5`, the owner's Claude plan) in an isolated folder with `--strict-mcp-config`. It could act financially only through the five `@nweta/signer` MCP tools. Shell, PowerShell, file, web and sub-agent tools were disabled. Claude Code's other built-in, non-financial tools stayed available; the step 2 transcript shows `ToolSearch`. The agent accepted the terms, paid 0.03, bought one x402 resource and was refused twice by its session limits. Transcripts are in [proposal-b-agent](proposal-b-agent/). |
| Human approval | The approver's Privy embedded wallet approved one exact intent from the production `/agreements` page (`0xe4504f36…3752`). Gas was pinned at 67,151 or less, with a 0.05 gwei maximum fee. |
| Agreement state | Accepted, **revoked** (agent authority ended) and **not closed**. 0.28 USDC stays in the account. After 2026-12-20 16:00 UTC, the owner can call `close()` to return it. |

## x402: live versus fork-tested

| Kind | What | Evidence |
| --- | --- | --- |
| **Mainnet and production** | 402 discovery with the exact `nweta-receipt` offer. One 0.01 payment (`0x280c…18c5`). The seller refused redemption until the block was finalized. `resume_x402_purchase` with the same key then redeemed the same transaction (`recovered: true`) and delivered the content. No second payment was made. | `proposal-b-agent/step5-*.jsonl`; the signer journal |
| **Fork-tested only** | A paid transaction replayed for a new challenge is rejected. Interruption at six points recovers with exactly one payment. | `docs/signer-fork-test.json` (59/59) |
| **Deterministic** | The hosted seller against production storage: forged or missing attribution, underpayment, cross-challenge reuse, concurrent idempotent redemption | `protocol/verify-x402-storage.mjs` (12/12) |

No live replay-rejection test was run, and none is claimed.

## Production services

| Item | Evidence |
| --- | --- |
| Frontend | https://nweta.vercel.app (Vercel). The judge entry is `/judge`. |
| API | https://nweta-api.delealufejoel.workers.dev. After the demonstration, `/health` shows settlement and x402 **disabled**, and `/v1/x402/report` returns 404. |
| Proof indexer | Supabase Cron (pg_cron and pg_net) calls the leased, token-authenticated `POST /internal/indexer/run` every 5 minutes. `GET /v1/proof/decisions?account=0xa10E…41e2` returns all 12 events (accepted, 8 decisions, approved, brakeReset, revoked). Health is at `/v1/indexer/status`. |
| Database | Supabase Postgres, migrations 0001–0009, RLS on every table, `service_role` only |
| Packages | `@nweta/policy-sdk`, `@nweta/cli`, `@nweta/mcp`, `@nweta/tools` and `@nweta/signer` 0.1.0 on npm. Registry tarballs match the reviewed archives ([NPM-RELEASE.md](NPM-RELEASE.md)). |
| Hosted MCP | `POST /mcp`, read-only, six tools |

## Automated tests (local and CI)

| Suite | Result |
| --- | --- |
| Backend (Vitest) | 44 passed |
| Hosted x402 seller (`node --test`) | passed |
| Signer fork acceptance | 59/59 |
| Digest-signing fork test | 6/6 |
| CI | Nweta CI and Protocol v2 green on every pushed commit through `7d9516e` |

## Not done, or not live

- **DeWEB:** proposal ready ([FINAL-PROPOSALS.md](FINAL-PROPOSALS.md#deweb-publication-proposal)) but not approved, funded or published.
- **TapeSend:** gated.
- **Hackathon entry:** not submitted.
- **Settlement and x402:** switched off. The agreement is revoked but not closed.
- **Audit and accessibility:** no independent audit and no conformance claim. Non-English languages await native-speaker review.
