# Submission evidence

Status as of 2026-12-06 at commit `c34c918`. Every row states how it was evidenced. **Mainnet** means a read or receipt from X Layer chain 196. **Production** means the hosted services. **Fork** means an isolated local Anvil fork of X Layer. **Deterministic** means a fixture or simulated component, labelled as such. Nothing below claims a real payment, an audit or accessibility conformance.

## Live on X Layer mainnet

| Item | Evidence |
| --- | --- |
| TapeOut processor | `0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355`, registered by the official factory |
| Agreement circuit graph | Circuits 38 (C07 duplicate guard), 39 (C08 brake, LATCH), 40 (sum block), 41 (wrapper), 42 (comparator) and 43 (root). The root has eight direct REFs, for 312 NAND plus 1 LATCH. Receipts, ownership, exact bytes and vectors are in [Stage 2 verification](stage-two-verification.json) and the [deployment journal](DEPLOYMENT-JOURNAL.md). |
| Read-only evaluation | `POST /v1/circuits/:id/evaluate` and the Proof page run `eth_call` against circuits 38–43 after checking chain, metadata, netlist hash and owner |
| Fork decision replay | All 9 fork payment decisions replayed exactly on mainnet circuit 43 ([evidence](fork-demo-mainnet-replay.json)) |
| Deployer state | Nonce 10. No Stage 3 transaction has been sent. |

## Production services

| Item | Evidence |
| --- | --- |
| Frontend | https://nweta.vercel.app (Vercel); judge entry `/judge` |
| API | https://nweta-api.delealufejoel.workers.dev. `/health` reports authentication, database, transcription, mainnet read-only and strict rate limit as on; settlement and x402 are off. |
| Database | Supabase Postgres project `nweta`, migrations 0001–0007 applied by CLI after dry runs. 25 tables, all with RLS. anon and authenticated have no table privileges; only the Worker's `service_role` does. |
| Live authentication | Owner signed in with Privy on production and saved onboarding preferences. The Worker verified the ES256 access token, and Supabase holds the resulting profile row. |
| Two-user isolation | `backend/scripts/isolation-test.mjs`, real Worker code against the production database with two synthetic subjects: **17/17**. Covers profiles, contacts and drafts persisted, and cross-user read, overwrite and delete refused. |
| Hosted MCP | `POST /mcp`, Streamable HTTP, read-only, six tools. Verified with MCP Inspector CLI 2.18.0, the official MCP SDK, OpenAI Agents and LangGraph examples. Rate limited: a 30-request burst gave 20 × 200 and 10 × 429. |
| x402 purchase storage | `protocol/verify-x402-storage.mjs`, the hosted seller against the production `x402_purchases` table and `bind_x402_purchase`, with a **deterministic chain fixture**: **12/12**. Covers 402 discovery; refusal of excessive price, out-of-scope seller, missing or forged EIP-191 attribution, unfinalized payment and underpayment; idempotent concurrent redemption; cross-challenge reuse refused. Test rows were removed. The route stays disabled. |
| Agent acceptance | `/agents/accept` reads the exact terms. It allows acceptance only by the agreement's own agent signer, only for official or fork accounts, and never on mainnet until Stage 3 is verified. The headless path is `nweta inspect` / `accept-tx` ([`@nweta/cli`](https://www.npmjs.com/package/@nweta/cli) 0.1.0) and `acceptAgreement` in `@nweta/policy-sdk/agreement`. |

## Fork evidence (isolated X Layer fork, impersonated accounts)

| Item | Evidence |
| --- | --- |
| Full demonstration sequence | 21 steps across deployer, agent and approver, with gas per participant ([rehearsal](fork-demo-rehearsal.json), [logs](fork-demo-logs.json)) |
| Agent acceptance | CLI `accept-tx` refuses the wrong signer. After acceptance by the agent, `accepted: true`, and a repeat attempt reports "Already accepted". The production build's page reads the accepted account correctly. |
| Stage 3 executor | `protocol/test-stage-three-fork.mjs`: **8/8**. Covers recovery from a dropped response by nonce, six descriptors at CREATE-predicted addresses passing `verify()`, refusal of the template account row, account deployment with roles, terms and d8 binding read back, and keystore signing refused on a fork. Fork cost 0.000117 OKB against a 0.00100745 OKB maximum ([result](stage-three-fork-test.json)). |

## Automated tests (local and CI)

| Suite | Result |
| --- | --- |
| Protocol (`node --test`) | 44 passed |
| Backend (Vitest) | 29 passed |
| Contracts (Forge) | 30 passed |
| Frontend unit | 4 passed |
| Framework examples (OpenAI Agents, LangGraph) | 4 passed. Uses a deterministic scripted model, **not** a live model run. |
| Hosted Playwright (desktop and mobile, axe) | 50 passed, 2 skipped (local-only) |
| CI | Nweta CI and Protocol v2 both green on `c34c918` |

## Not done or not live

- Stage 3 deployment (six descriptors and the policy account) is **not approved**. The account row needs the owner's agent, approver and payout addresses.
- No real payment, settlement or x402 sale has happened. `LIVE_ENABLED=false` and `X402_ENABLED=false`.
- `@nweta/policy-sdk`, `@nweta/cli`, `@nweta/mcp` and `@nweta/tools` 0.1.0 are published on npm; registry checksums match the reviewed archives (see [NPM-RELEASE.md](NPM-RELEASE.md)). No provenance attestation (local publication).
- The DeWEB publication refresh and the TapeSend gate are open.
- No independent audit and no accessibility conformance claim. Non-English languages await native-speaker review.
