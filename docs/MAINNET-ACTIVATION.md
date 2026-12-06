# Mainnet activation procedure (prepared, not executed)

Nothing here is authorised by this document. Each numbered stage needs the owner's separate,
explicit approval of its exact scope and expenditure ceiling, recorded in the
[deployment journal](DEPLOYMENT-JOURNAL.md). The contracts are not independently audited; the live
demonstration uses builder-controlled wallets and funds only. The legacy vault stays off throughout.

## 0. Before anything is funded

1. Owner supplies three public addresses: human approver, agent signer, payout recipient.
2. Owner completes the Privy approval-signing check (below) with the approver wallet. No funding
   is requested for an approver wallet that has not passed it.
3. Generate Proposal A (Stage 3) and Proposal B (demonstration) with the real addresses, bound to
   the reviewed commit and record hash, with a fresh fork rehearsal of both. Recalculate funding.

## 1. Stage 3 deployment (approval A)

`powershell scripts/execute-stage-three.ps1` with the approved record: six descriptors (nonces
10–15) and the account (nonce 16) from deployer `0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710`.
The executor checks the frozen bytecode, circuits 38–43, attestations, zero value, gas and fee
ceilings, predicted versus actual addresses, `verify()`, account roles, USDC asset, descriptor
bindings and the independently computed terms hash, then `node protocol/stage-three.mjs verify`
must report `complete`. Record hashes, fees and receipt-derived addresses in the journal.

## 2. Configuration from verified receipts (no funds move)

1. `backend/src/decisions.ts` `OFFICIAL_ACCOUNTS`: `{address, deployTx, deployer}` from the receipt.
   `frontend/lib/official.ts` `OFFICIAL_ACCOUNTS`: the same address.
2. Worker vars: `INDEXER_START_BLOCK` = deployment block; `DECISION_INDEXER_ENABLED=true`; cron
   `*/5 * * * *` in `env.production.triggers`. Deploy: `cd backend; npx wrangler deploy --env production`.
3. Vercel production: `NEXT_PUBLIC_SHARED_POLICY_ACCOUNT`, `NEXT_PUBLIC_SHARED_SUM_DESCRIPTOR` (41),
   `NEXT_PUBLIC_SHARED_COMPARE_DESCRIPTOR` (42), `NEXT_PUBLIC_SHARED_ROOT_DESCRIPTOR` (43),
   `NEXT_PUBLIC_HISTORY_START_BLOCK`. Keep `NEXT_PUBLIC_LIVE_ENABLED=false`,
   `NEXT_PUBLIC_LEGACY_VAULT=false`, `NEXT_PUBLIC_ENABLE_FORK_TESTING=false`. Redeploy.
4. Verify: `GET /health` shows `agreementAccount: configured`, `decisionIndexer: configured`,
   settlement and x402 still `disabled`; `/agents/accept?account=…` shows the official account; the
   Proof page lists only that account. The first cron runs index from the deployment block in
   100-block ranges, at most 8 per run, holding back 12 confirmations.

## 3. Agent acceptance (agent signer, its own key)

`npx @nweta/cli inspect <account>` → review → `npx @nweta/cli accept-tx <account> <agent>` →
`cast send … --keystore <agent.json>`. Or `/agents/accept` with a browser wallet. Confirm `accepted`
on-chain and in the Proof explorer.

## 4. Financial demonstration (approval B)

Owner funds the account with 0.50 USDC; then the approved sequence: human payment 0.02, agent
payment 0.03, hosted x402 purchase 0.01 (exact `taskScope`), duplicate refusal, approval-required
refusal, exact human approval, approved payment 0.15, over-cap refusal, brake latch, refusal while
latched, brake reset, post-reset payment 0.01, then agent revocation after every agent-dependent
step, and a post-revocation `eth_call` (not a broadcast revert). Expected paid total 0.22 USDC,
remaining 0.28 USDC.

## 5. Hosted x402 activation (inside approval B)

Set `X402_ACCOUNT`, `X402_ACTOR` (agent), `X402_RECIPIENT` (payout) as vars and `X402_BUYER_TOKEN`
as a secret (see ENVIRONMENT.md), then `X402_ENABLED=true` and deploy. `/health` must show
`x402: configured` before the purchase. The seller converts `0.01` to exactly 10000 micro-USDC,
requires 12 confirmations and finality, verifies receipt attribution signed by the actor, stores the
purchase atomically and serves idempotent retrieval. A redemption timeout is resolved by retrieving
the existing purchase, never by paying again. The `nweta-receipt` scheme is Nweta's own, not a
standard facilitator scheme.

## 6. Settlement capability

`LIVE_ENABLED=true` / `NEXT_PUBLIC_LIVE_ENABLED=true` only for the approved demonstration window.
Enabling it does not open the legacy ERC-4337 route (separate `ACCOUNT_ABSTRACTION_ENABLED`, never set).

## 7. DeWEB (last, separate approval)

After the demonstration and hosted x402 are verified. Refresh the artifact and proposal at that
time; deployer transactions before Stage 3 would invalidate the predicted Stage 3 addresses.

---

## Owner-assisted Privy approval-signing check

Proves that your Privy wallet can sign the d8 agreement's `approve(Intent, actor)` on chain 196,
without sending anything and without funds.

1. Open https://nweta.vercel.app/login and sign in with the account whose wallet will be the approver.
2. Open the account menu (your initial, top right) → **Wallets**.
3. Under **Balances and signing**, find **Nweta account wallet (Privy embedded)** and choose
   **Check approval signing**.
4. Privy shows a signature request. Check that it is for X Layer (196) and approve it.
5. The row should show: *Passed: 0x… signed approve(Intent, actor) for chain 196. Not broadcast.*

What it signs: an `approve` call with a transaction nonce of 4,000,000,000, so it can never be
included on-chain even if someone broadcast it. The page verifies the signed bytes locally (chain,
target, calldata and recovered signer) and never sends them. If it reports that the wallet does not
offer sign-only transactions, report that message: it is a finding about the wallet, not a pass.
Send the address and the result line. That address is the human approver for Proposal A.
