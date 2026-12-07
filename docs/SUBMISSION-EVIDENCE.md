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
| Controlled financial demonstration (Proposal B) | 13 transactions and 3 read-only checks. The payout received 0.22 USDC. The owner's payments of 0.15 without approval, 0.21 over the cap and 0.01 while latched were refused on chain. Claude Code accepted, paid 0.03 and bought the x402 resource; the owner executed 0.02, the approved 0.15 and the post-reset 0.01. The approver's single Privy approval was spent exactly once. The brake was reset, and the agent revoked its authority. Total fees 0.000985741 OKB. The receipts table is in the [deployment journal](DEPLOYMENT-JOURNAL.md). |
| Independent replay | All 8 decisions were replayed with `npx @nweta/cli@0.1.0 verify`. **32 of 32** circuit evaluations match. See the [summary](proposal-b-agent/replay-summary.txt) and the [unedited outputs](proposal-b-agent/replay/). |
| Actual model-driven agent | Claude Code ran headless (`claude-sonnet-5`, the owner's Claude plan) in an isolated folder with `--strict-mcp-config`. It could act financially only through the five `@nweta/signer` MCP tools. Shell, PowerShell, file, web and sub-agent tools were disabled. Claude Code's other built-in, non-financial tools stayed available; the step 2 transcript shows `ToolSearch`. The agent accepted the terms, paid 0.03, bought one x402 resource and was refused twice by its session limits. Transcripts are in [proposal-b-agent](proposal-b-agent/). |
| Human approval | The approver's Privy embedded wallet approved one exact intent from the production `/agreements` page (`0xe4504f36…3752`). Gas was pinned at 67,151 or less, with a 0.05 gwei maximum fee. |
| Agreement state | Accepted, **revoked** (agent authority ended) and **not closed**. 0.28 USDC stays in the account. After 2026-12-20 16:00 UTC, the owner can call `close()` to return it. |

## DeWEB publication (mainnet)

| Item | Evidence |
| --- | --- |
| Container | `0x2a9dfb568641B6Ae29957571D4450b2faC0928E9`, opened for circuit 43 on processor 272 |
| Content | `/index.html`: 38,521 bytes in 4 chunks, `text/html`, SHA-256 `0x844c71c474a762e75b003adde81fef76eda3f6ba9c3379d3dec9b91bcc92fb87`. Every byte was read back with `readRange` and `read()` and matches the artifact rebuilt by `node protocol/build-web.mjs`. |
| Resolution (on chain) | `DomainBinding.isLive("43.2.272.tape", container)` is true, and `fallbackPath` is `/index.html` |
| Binding | 12 months: `paidUntil` 1827740792, which is 2027-12-02 09:46:32 UTC, 31,104,000 s after the bind block. Fee 0. |
| Transactions | 7, all successful and canonical. Total cost 80,192,266,689,613,334 wei (0.08 OKB container fee plus 0.000192 OKB gas), within the approved 80,585,162,650,000,000. |
| Rendering | The bytes read back from mainnet rendered in Chromium with no external requests |
| TapeKit gateway | https://43-2-272.tapekit.org/proof renders the artifact, and `/.tape/status` reports `/index.html` verified against chain. The bare root returns 404 because the gateway strips the leading slash and the file is stored as `/index.html`; fixing that needs a new transaction, which is not authorised. |

Full record: [deweb-publication.json](deweb-publication.json); transaction list: [deployment journal](DEPLOYMENT-JOURNAL.md).

## TapeSend notices (mainnet)

| Item | Evidence |
| --- | --- |
| Sender and recipient | Circuit 43's container `0x2a9d…28E9` (holder unchanged: the deployer) to the agreement endpoint `0x…00c4 ‖ 0xa10E…41e2` on hub `0xe61A…25ee` |
| Implementation | `0xf6b8…9261`, runtime code hash `0x3857…4b9e`, checked on two operators before signing and again before every broadcast |
| Transactions | 7 at nonces 32–38, value 0, all successful and canonical on two providers. Total 22,725,001,136,250 wei, against the approved 102,020,150,000,000. |
| Delivery | Inbox and outbox 0 → 7. All 7 payloads match their stored digests, and each arrived exactly once. Read back on a second provider. |
| Meaning | Historical events from the completed demonstration; not approval requests, not active authority |

Record: [tapesend-mainnet-verify.json](tapesend-mainnet-verify.json), [TAPESEND.md](TAPESEND.md), [deployment journal](DEPLOYMENT-JOURNAL.md).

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
| Backend (Vitest) | 55 passed |
| Protocol (`node --test`) | 51 passed |
| Frontend unit | 35 passed |
| Hosted x402 seller (`node --test`) | passed |
| Signer fork acceptance | 59/59 |
| Digest-signing fork test | 6/6 |
| CI | Nweta CI and Protocol v2 green on every pushed commit through `7d9516e` |

## Not done, or not live

- **TapeKit root URL:** `/` returns 404; `/proof` works.
- **TapeSend:** the hub implementation is trusted by owner decision (pinned address and code hash), not audited or reproduced. Notices are public and historical; automatic delivery is not live.
- **Voice:** owner-assisted acceptance passed on iPhone in production.
- **Hackathon entry:** not submitted.
- **Settlement:** live for user-created agreements since the 7 December 2026 activation (`/health` settlement `configured`). **Hosted x402:** disabled. The demonstration agreement is revoked but not closed.
- **Audit and accessibility:** no independent audit and no conformance claim. Non-English languages await native-speaker review.
