# Environment readiness (2026-12-06)

Secret values were never read or printed. Secrets are reported as present (by name in
`wrangler secret list` / `vercel env ls`) and as operational only where a runtime check proved it.
"Local" is `backend/.dev.vars` / `frontend/.env.local`: protected files that were not opened, so
their contents are reported as unknown. `wrangler` 4.171.0 merges `vars` from `wrangler.jsonc` with
`.dev.vars`, where `.dev.vars` wins; a blank line in `.dev.vars` therefore overrides a public `vars` value.

## Backend (Cloudflare Worker `nweta-api`)

| Variable | Purpose | Required | Local | Cloudflare production | Operational verification | Remaining dependency | Owner action |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `ALLOWED_ORIGIN` | CORS origin | yes | var `http://localhost:3000` | var `https://nweta.vercel.app` | live site calls the API | — | — |
| `CHAIN_ID` | `196` | yes | var | var `196` | preflight validates | — | — |
| `XLAYER_RPC_URL` | X Layer RPC | yes | var `https://rpc.xlayer.tech` | var, same | chain 196, finalized and historical reads (block 10,000,000) succeed | — | — |
| `TAPEOUT_PROCESSOR_ADDRESS` | TapeOut processor | yes | var | var `0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355` | code present; circuits 38–43 read back with pinned netlist hashes | — | — |
| `USDC_ADDRESS` | native USDC | yes | unknown | **secret** (present; same reviewed address expected) | on-chain `symbol()` USDC, `decimals()` 6 | — | optional: leave as is (not duplicated as a var) |
| `PRIVY_APP_ID` | sign-in | yes | unknown | secret present | real Privy tokens verified in production (earlier session) | — | — |
| `PRIVY_VERIFICATION_KEY` | token verification | yes | unknown | secret present | as above | — | — |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | persistence | yes | unknown | secrets present | authenticated persistence and two-user isolation 17/17; migration 0008 functions exercised | — | — |
| `OPENAI_API_KEY` | transcription | optional | unknown | secret present | not exercised this session | owner-approved minimal test | approve one short transcription |
| `OPEN_EXCHANGE_RATES_APP_ID` | indicative currencies | optional | unknown | secret present | not exercised this session | — | — |
| `LIVE_ENABLED` | d8 settlement gate | yes | `false` | var `false` | health: `settlement: disabled` | Stage 3 + approval | approve activation later |
| `MAX_BODY_BYTES` | request bound | yes | `1000000` | var | — | — | — |
| `DECISION_INDEXER_ENABLED` | Proof explorer indexer | yes | `false` | var `true` | adapter tests 12/12; production DB functions exercised on isolated chain 31337 | verified Stage 3 account in `OFFICIAL_ACCOUNTS` | — |
| `INDEXER_RUN_TOKEN` | authenticates `POST /internal/indexer/run` (Supabase Cron) | yes, to schedule | unset | Worker secret; the same value is in Supabase Vault as `nweta_indexer_token` | token tests in `indexer-run.test.ts` | 64 hex characters, indexing only. Never the service-role key or the buyer token | — |
| `INDEXER_START_BLOCK` | first block | after Stage 3 | blank | `77819788` | indexer never starts before the verified deployment block | Stage 3 receipt | — |
| `INDEXER_CONFIRMATIONS` | finality depth | yes | `12` | var `12` | — | — | — |
| `INDEXER_BATCH_SIZE` | log range | yes | `100` | var `100` | capped at 100 in code | — | — |
| `INDEXER_MAX_RANGES` | work per cron run | yes | `8` | var `8` | bounded-resume test | — | — |
| `X402_ENABLED` | seller gate | yes | `false` | var `false` | seller refuses unless fully configured | Stage 3 + approval | approve activation later |
| `X402_RESOURCE_URL` | paid resource | yes | public | var `https://nweta-api.delealufejoel.workers.dev/v1/x402/report` | — | — | — |
| `X402_PRICE` | decimal USDC | yes | `0.01` | var `0.01` | converts to exactly 10000 micro-USDC (test) | — | — |
| `X402_CONFIRMATIONS` | finality | yes | `12` | var `12` | — | — | — |
| `X402_ACCOUNT` | agreement account | after Stage 3 | blank | unset | must be in `OFFICIAL_ACCOUNTS` | Stage 3 receipt | — |
| `X402_ACTOR` | agent signer | after addresses | blank | unset | must equal the agreement's agent | agent address | supply the agent address |
| `X402_RECIPIENT` | payout recipient | after addresses | blank | unset | must equal the agreement's payout | payout address | supply the payout address |
| `X402_BUYER_TOKEN` | buyer bearer token | at x402 activation | unknown | **missing** | — | shared secret for seller and buyer | see "Buyer token" below |
| `TAPEOUT_CIRCUIT_ID` | legacy C01 adapter | legacy | — | unset | d8 uses circuits 38–43 from `src/config.ts` | — | none; do not set |
| `BUNDLER_URL`, `PAYMASTER_URL`, `ACCOUNT_ABSTRACTION_ENABLED` | legacy ERC-4337 path | legacy | — | unset | route closed; `LIVE_ENABLED` no longer opens it | — | none |
| `WEBHOOK_SECRET` | webhooks | legacy | — | unset | route closed; no provider integrated | — | none |
| `LEGACY_TRANSFER_INDEXER` | legacy vault indexer | legacy | — | var `false` | not scheduled unless `true` | — | none |

`GET /health` now reports each capability as `operational | configured | disabled | missing |
awaiting-deployment | unavailable`, plus configuration problems, without secret values. Flags alone
never make settlement or x402 `configured`.

### Buyer token (when x402 is activated)

Generate it on the machine that runs the buyer, without displaying it, and set it on both sides:

```powershell
$t = node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))"; $t | npx wrangler secret put X402_BUYER_TOKEN --env production; [Environment]::SetEnvironmentVariable('NWETA_X402_BUYER_TOKEN',$t,'User'); Remove-Variable t
```

Run it from `backend/`. The buyer reads `NWETA_X402_BUYER_TOKEN`. Never put the token in a
`NEXT_PUBLIC_*` variable, MCP config shared with others, or Git.

## Frontend (Vercel `nweta`)

| Variable | Required | Vercel production | Value / status |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | yes | present | `https://nweta-api.delealufejoel.workers.dev` |
| `NEXT_PUBLIC_PRIVY_APP_ID` | yes | present | public app id (not a secret) |
| `NEXT_PUBLIC_XLAYER_RPC_URL` | yes | present | `https://rpc.xlayer.tech` |
| `NEXT_PUBLIC_CHAIN_ID` | yes | present | `196` |
| `NEXT_PUBLIC_USDC_ADDRESS` | yes | present | `0xB6CEceAB302E2E4948951eE7843FC24E92933061` |
| `NEXT_PUBLIC_LIVE_ENABLED` | yes | present | `false` |
| `NEXT_PUBLIC_LEGACY_VAULT` | yes | **added 2026-12-06** | `false` |
| `NEXT_PUBLIC_ENABLE_FORK_TESTING` | yes | **added 2026-12-06** | `false`; `?rpc=` is ignored unless `true` at build time |
| `NEXT_PUBLIC_SHARED_POLICY_ACCOUNT` | after Stage 3 | unset | verified account |
| `NEXT_PUBLIC_SHARED_SUM_DESCRIPTOR` | after Stage 3 | unset | circuit 41 descriptor |
| `NEXT_PUBLIC_SHARED_COMPARE_DESCRIPTOR` | after Stage 3 | unset | circuit 42 descriptor |
| `NEXT_PUBLIC_SHARED_ROOT_DESCRIPTOR` | after Stage 3 | unset | circuit 43 descriptor |
| `NEXT_PUBLIC_HISTORY_START_BLOCK` | after Stage 3 | unset | deployment block |
| `NEXT_PUBLIC_FACTORY_ADDRESS` | legacy | unset | leave unset; it is not the TapeOut factory or the d8 account |

## Local agent, CLI and MCP

| Variable | Used by | Value |
| --- | --- | --- |
| `NWETA_RPC_URL` | `@nweta/cli`, `@nweta/mcp` | default `https://rpc.xlayer.tech` |
| `NWETA_KEYSTORE_PASSWORD` | `nweta wallet create` (unattended only) | secret; prefer the hidden prompt |
| `NWETA_X402_RESOURCE` | `@nweta/mcp` `inspect_purchase` | `https://nweta-api.delealufejoel.workers.dev/v1/x402/report` |
| `NWETA_X402_RECIPIENT` | `@nweta/mcp` | the payout address, once supplied |
| `NWETA_X402_MAX_AMOUNT` | `@nweta/mcp` | `0.01` |
| `NWETA_X402_BUYER_TOKEN` | `@nweta/mcp` | secret, see above |
| `NWETA_MCP_URL` | examples | default hosted MCP |

The agent's private key lives only in its encrypted keystore. No signing key or keystore passphrase
belongs in Cloudflare, Vercel or MCP configuration.
