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
- `GET /v1/circuits` lists circuits 38–43, the processor, the owner and `settlement: "not deployed"`.
- `POST /v1/circuits/:id/evaluate` runs a read-only `eth_call` on X Layer mainnet. Before answering, it verifies the chain ID, `circuitInfo`, the netlist keccak and the owner. Malformed bit strings are rejected with 400 before any RPC call. If the RPC fails it returns 503 with a retry message, and the frontend recovers.
  - 42(5,9) returns `0x01`.
  - 39 with a violation returns output `0x00` and next state `0x01`.
  - 43 with the defaults returns `0x03` (payment allowed, brake allows).
  - 43 with amount 100001 is refused.
- Rate limiting: there is an in-isolate limiter plus the free `ratelimits` binding (20 requests per 60 s per IP). Both are approximate per location. Bursts of 40–45 requests did not produce a 429. Treat this as best-effort; a strict limit needs a WAF rule on a custom domain zone.
- Production config sets `LIVE_ENABLED=false` and `X402_ENABLED=false`, has no cron, and holds no signing key.

## Frontend evidence (hosted)
- `/`, `/judge`, `/circuits`, `/agreements`, `/app/send` and `/protocol/index.html` return 200.
- Headers: CSP (`frame-ancestors 'none'; base-uri 'self'; object-src 'none'`), HSTS, nosniff and a referrer policy.
- Hosted Playwright (`PLAYWRIGHT_BASE_URL=https://nweta.vercel.app`): 17 passed, 3 skipped (local-only) across desktop and mobile. This covers axe checks, overflow, the real mainnet root decision (allowed, and refused at 100001) and the error state.
- Production HTML contains no fixture, anvil or test-endpoint strings.

## Configuration status
| Integration | Status | Owner action |
|---|---|---|
| X Layer RPC | Configured (public `rpc.xlayer.tech`, with fallbacks) | None |
| Supabase | **Not configured** | Create a free project at supabase.com. Apply `supabase/migrations/0001–0004` in the SQL editor. Then, in `backend/`, run `npx wrangler secret put SUPABASE_URL --env production` and `npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY --env production` (Project Settings → API). After that, re-enable the indexer cron in `wrangler.jsonc`. |
| Privy auth and wallet | **Not configured** | Create an app at dashboard.privy.io and add `https://nweta.vercel.app` to its allowed origins. Set the Worker secrets `PRIVY_APP_ID` and `PRIVY_VERIFICATION_KEY` (Configuration → App settings). Set `NEXT_PUBLIC_PRIVY_APP_ID` in Vercel (`vercel env add NEXT_PUBLIC_PRIVY_APP_ID production`), then redeploy. |
| Voice transcription | **Not configured, metered** | `OPENAI_API_KEY` is paid per use and needs explicit owner approval before it is set. Until then, transcription returns its "not configured" state. |
| Hosted x402 | Code and tests present, **disabled** | Keep `X402_ENABLED=false`. Enabling it needs the deployed account (Stage 3) and separate approval. |
| Settlement | **Disabled** | `LIVE_ENABLED=false` everywhere. |

Secrets never go in `wrangler.jsonc`, Git, or `NEXT_PUBLIC_*` variables.

## Checks only the owner can perform
- Microphone permission and real transcription on a phone, once a key is approved.
- Privy login and connecting a wallet extension.
- Prompting a switch to network 196.
- Any signing. The AI never signs, and the backend holds no keys.

## Redeploy
```powershell
npx wrangler deploy --env production   # from backend/
```
```powershell
vercel deploy --prod --yes             # from the repo root (rootDirectory=frontend)
```
