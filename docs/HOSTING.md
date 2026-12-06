# Hosting (free tier, settlement disabled)

Status as of 2026-12-06. Nothing here spends funds, signs, or enables settlement.

## Public URLs
| Surface | URL | Plan |
|---|---|---|
| Frontend (Vercel) | https://nweta.vercel.app | Hobby (free) |
| Judge entry | https://nweta.vercel.app/judge | — |
| Live circuits | https://nweta.vercel.app/circuits | — |
| Policy lab | https://nweta.vercel.app/protocol/index.html | — |
| API (Cloudflare Workers) | https://nweta-api.delealufejoel.workers.dev | Workers Free |

Hosting accounts: both Vercel and Cloudflare are signed in as `delealufejoel`. The owner should confirm that is the intended account, or transfer the projects.

Individual Vercel deployment URLs sit behind Vercel Authentication. Only the production alias is public.

## Backend evidence (hosted)
- `GET /health` returns 200, with HSTS, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY` and nosniff.
- CORS allows only `https://nweta.vercel.app`. Other origins, for example `evil.example`, get no allow header.
- Authenticated routes return 401 without a Privy token. The x402 routes return 404 because `X402_ENABLED=false`.
- `POST /mcp` serves the read-only hosted MCP (six tools, 60 requests per minute).
- `/health` capabilities: authentication, database, transcription, mainnetReadOnly and strictRateLimit are true; settlement and x402 are false.
- `GET /v1/circuits` lists circuits 38–43, the processor, the owner and `settlement: "not deployed"`.
- `POST /v1/circuits/:id/evaluate` runs a read-only `eth_call` on X Layer mainnet. Before answering, it verifies the chain ID, `circuitInfo`, the netlist keccak and the owner. Malformed bit strings are rejected with 400 before any RPC call. If the RPC fails it returns 503 with a retry message, and the frontend recovers.
  - 42(5,9) returns `0x01`.
  - 39 with a violation returns output `0x00` and next state `0x01`.
  - 43 with the defaults returns `0x03` (payment allowed, brake allows).
  - 43 with amount 100001 is refused.
- Rate limiting: there is an in-isolate limiter plus the free `ratelimits` binding (20 requests per 60 s per IP). Both are approximate per location. Bursts of 40–45 requests did not produce a 429. Treat this as best-effort; a strict limit needs a WAF rule on a custom domain zone.
- Production config sets `LIVE_ENABLED=false` and `X402_ENABLED=false`, has no Worker cron (Supabase Cron calls the leased `/internal/indexer/run`), and holds no signing key.

## Frontend evidence (hosted)
- `/`, `/judge`, `/circuits`, `/agreements`, `/app/send` and `/protocol/index.html` return 200.
- Headers: CSP (`frame-ancestors 'none'; base-uri 'self'; object-src 'none'`), HSTS, nosniff and a referrer policy.
- Hosted Playwright (`PLAYWRIGHT_BASE_URL=https://nweta.vercel.app`): 17 passed, 3 skipped (local-only) across desktop and mobile. This covers axe checks, overflow, the real mainnet root decision (allowed, and refused at 100001) and the error state.
- Production HTML contains no fixture, anvil or test-endpoint strings.

## Configuration status
| Integration | Status | Owner action |
|---|---|---|
| X Layer RPC | Configured (public `rpc.xlayer.tech`, with fallbacks) | None |
| Supabase | **Live.** Project `nweta` (eu-west-1); migrations 0001–0007 applied with `supabase db push --remote` after dry runs | Future migrations: `npx supabase db push --remote --dry-run`, then apply. Do not reset or repair history. Migrations 0008 and 0009 are applied. The `nweta-decision-indexer` job runs every five minutes. pg_net objects stay granted to PUBLIC by `supabase_admin`, which the project cannot revoke; the mitigations are in the deployment journal. |
| Privy auth and wallet | **Live.** Owner sign-in and saved preferences verified on production | `PRIVY_VERIFICATION_KEY` must be the complete multi-line PEM; a truncated key makes every session "Invalid session". |
| Voice transcription | **Configured, metered** (`OPENAI_API_KEY` set at the owner's instruction) | Usage is billed per request; remove the secret to disable. |
| Hosted x402 | Code and tests present, **disabled** | Keep `X402_ENABLED=false`. Enabling it needs the deployed account (Stage 3) and separate approval. |
| Settlement | **Disabled** | `LIVE_ENABLED=false` everywhere. |

Secrets never go in `wrangler.jsonc`, Git, or `NEXT_PUBLIC_*` variables.

## Checks only the owner can perform
- Microphone permission and real transcription on a phone, once a key is approved.
- Connecting a wallet extension (Privy email login was verified by the owner on 2026-12-06).
- Prompting a switch to network 196.
- Any signing. The AI never signs, and the backend holds no keys.

## Redeploy
```powershell
npx wrangler deploy --env production   # from backend/
```
```powershell
vercel deploy --prod --yes             # from the repo root (rootDirectory=frontend)
```
