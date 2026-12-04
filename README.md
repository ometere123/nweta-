# Nweta

Money on your terms. Accessibility-first stablecoin payments with deterministic user-controlled financial protection.

## Architecture
Next.js on Vercel (frontend only), Hono on Cloudflare Workers (all private APIs), Supabase PostgreSQL (no D1), X Layer USDC and TapeOut. The protected account is a purpose-built USDC vault controlled by the user's signer; it is not an ERC-4337 smart account yet. Never deposit unsupported assets into it.

## Run
Node 22+, npm, Foundry. Install independently in frontend and backend with npm install. Copy frontend/.env.example to .env.local and backend/.dev.vars.example to .dev.vars (never commit). npm run dev in each directory. With no live environment, the frontend has a clearly labelled local demonstration; its payments never move funds. Live mode requires a configured Privy app, verified contract deployment, Workers secrets, and user gas funding. See docs/DEPLOYMENT.md.

## Status
Implementation candidate, not audited or deployed. Do not use real funds until all acceptance gates in docs/DEPLOYMENT.md pass. No fiat custody, deposits or withdrawals; displayed FX values are estimates. Gas sponsorship and account recovery are provider-dependent future integration gates. The repository contains source and tests; execution results must come from CI or local tools, not this README.
