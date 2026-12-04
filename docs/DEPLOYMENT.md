# Deployment gates
No deployment is performed here. Start with a dedicated test wallet, never a funded production key.

## 1. Verify and test
Follow [TESTING.md](../TESTING.md) and [ACCEPTANCE.md](../ACCEPTANCE.md). npm install in each app; run typecheck, build, tests, and forge test in contracts. Run node scripts/check-circuit.mjs from root. Review CI. Resolve dependency or compiler failures and commit lockfiles before deployment. Review protected-vault design with a security engineer. Do not use real funds.

## 2. TapeOut
Use the official X Layer deployment registry to obtain processor address and chain ID. Read processor fee and transistor requirements from verified contracts (do not assume BNB fees on X Layer). Obtain test tokens. Tape out the exact netlist in circuits/authorization.json via official tooling or cast send with signature tapeout(bytes,uint32,uint32), the correct fee and a local encrypted keystore. Read the minted ID from transaction events. Verify circuitInfo, netlist and all 16 eval vectors. See TAP-02 https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-02.md. Processor implementations may be upgradeable; the adapter checks netlist and expected result each execution, but processor outage can block withdrawals. Establish recovery/upgrade plan before real funds.

## 3. Keys and contract deployment
Generate a dedicated encrypted Foundry keystore locally: cast wallet new ~/.foundry/keystores. Never export or commit a raw private key. Use an interactive keystore password prompt. Fund only the demo network account with the minimum gas needed. Export EXPECTED_CHAIN_ID, TAPEOUT_PROCESSOR_ADDRESS, TAPEOUT_CIRCUIT_ID, USDC_ADDRESS and XLAYER_RPC_URL (verified network and token addresses only). Run from contracts: forge script script/Deploy.s.sol:Deploy --rpc-url "$XLAYER_RPC_URL" --account nweta-deployer --broadcast (replace account with generated keystore name; dry run without --broadcast first). Record verified addresses; verify on explorer. No production seed phrase or private key should enter the frontend, Workers or Supabase.

## 4. Supabase
Create project and apply `supabase/migrations/0001_init.sql` and `0002_mvp_lifecycle.sql` in order using Supabase CLI or SQL editor. No D1. Backend service key only in Workers secrets. The Worker owns application writes after verifying the Privy subject.

## 5. Cloudflare Workers
Set ALLOWED_ORIGIN to exact frontend domain. Set all secrets from backend/.dev.vars.example via wrangler secret put NAME (never commit). Set chain ID as non-secret var. Configure the scheduled indexer cron and Cloudflare edge rate limits for auth, voice, quotes and public rates before external access. Set provider usage budgets and maximum request body limits. Keep LIVE_ENABLED=false until the external gates pass. Deploy with npm run deploy. Verify /health, CORS, auth rejection, data isolation, FX, payment-live rejection and circuit endpoints.

## 6. Vercel
Select frontend as project root, Next.js preset, Node 22. Set public env names from frontend/.env.example. Start NEXT_PUBLIC_LIVE_ENABLED=false. Verify preview UI. Configure Privy allowed origins, user-controlled embedded signer, X Layer chain and recovery. Check compatibility of actual wallet SDK and chain. Users need OKB for gas unless compatible sponsorship is separately implemented. Set live enabled only after all payment tests pass. Vercel serves UI; Workers hosts private API. Do not place API keys in public frontend env.

## Acceptance checklist
- All CI jobs pass and lockfiles committed.
- Real processor and 16-vector verification, funded test payment, over-limit rejection, guardian approval bound to nonce/recipient/amount/deadline.
- No alternate token withdrawal path; recovery and processor outage reviewed.
- Inspect actual desktop/mobile/tablet in browser; complete manual screen reader, zoom and keyboard checks.
- Verify exchange timestamps, precise units and signed recipient; no false fiat payout claims.
- Review Privy auth issuer/audience/key and user wallet recovery; rate limits and privacy controls.
- Audit contracts and obtain compliance/legal approval before real funds.
- Complete outstanding integrations listed in docs/STATUS.md.

The deterministic FX, intent and UserOperation adapters are for local tests only. Before live mode, configure USDC_ADDRESS, INDEXER_START_BLOCK, INDEXER_CONFIRMATIONS, BUNDLER_URL, PAYMASTER_URL and provider secrets from `backend/.dev.vars.example`; never put those values in Git.

Recent transfer history reads bounded RPC ranges (up to 10,000 blocks). Configure NEXT_PUBLIC_HISTORY_START_BLOCK if appropriate; implement a durable event indexer for complete cross-device historical receipts before production.
