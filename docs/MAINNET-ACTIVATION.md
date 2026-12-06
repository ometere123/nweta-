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

`powershell -File scripts/execute-stage-three.ps1 -Record docs/xlayer-stage-three-account.json` with the approved record: six descriptors (nonces
10–15) and the account (nonce 16) from deployer `0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710`.
The executor checks the frozen bytecode, circuits 38–43, attestations, zero value, gas and fee
ceilings, predicted versus actual addresses, `verify()`, account roles, USDC asset, descriptor
bindings and the independently computed terms hash, then `node protocol/stage-three.mjs verify`
must report `complete`. Record hashes, fees and receipt-derived addresses in the journal.

## 2. Configuration from verified receipts (no funds move)

1. `backend/src/decisions.ts` `OFFICIAL_ACCOUNTS`: `{address, deployTx, deployer}` from the receipt.
   `frontend/lib/official.ts` `OFFICIAL_ACCOUNTS`: the same address.
2. Worker vars: `INDEXER_START_BLOCK` = deployment block; `DECISION_INDEXER_ENABLED=true`. The schedule is Supabase
   Cron (migration 0009), not a Worker cron, because the account's free cron slots are taken. pg_cron
   POSTs `/internal/indexer/run` every five minutes with the Vault secret `nweta_indexer_token`, which
   equals the Worker secret `INDEXER_RUN_TOKEN`. Production `triggers.crons` is empty. Deploy: `cd backend; npx wrangler deploy --env production`.
3. Vercel production: `NEXT_PUBLIC_SHARED_POLICY_ACCOUNT`, `NEXT_PUBLIC_SHARED_SUM_DESCRIPTOR` (41),
   `NEXT_PUBLIC_SHARED_COMPARE_DESCRIPTOR` (42), `NEXT_PUBLIC_SHARED_ROOT_DESCRIPTOR` (43),
   `NEXT_PUBLIC_HISTORY_START_BLOCK`. Keep `NEXT_PUBLIC_LIVE_ENABLED=false`,
   `NEXT_PUBLIC_LEGACY_VAULT=false`, `NEXT_PUBLIC_ENABLE_FORK_TESTING=false`. Redeploy.
4. Verify: `GET /health` shows `agreementAccount: configured`, `decisionIndexer: configured`,
   settlement and x402 still `disabled`; `/agents/accept?account=…` shows the official account; the
   Proof page lists only that account. `GET /v1/indexer/status` reports healthy. The first scheduled runs index from the deployment block in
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

## Owner-assisted Privy checks (three separate levels)

| Level | Proves | How | Expenditure |
| --- | --- | --- | --- |
| 1. Wallet ownership | You control the address Privy shows | Sign in. The Wallets panel lists the embedded wallet's full address and balances | none |
| 2. Sign-only support | The wallet can produce a signed `approve(Intent, actor)` transaction for chain 196 | **Check approval signing** (below) | none; nothing is broadcast |
| 3. Actual d8 approval compatibility | A real `approve` sent through the wallet's own send interface is accepted by a d8 account | After Stage 3, inside the approved demonstration (Proposal B, the "exact human approval" step) | only within Proposal B |

Level 2 is not level 3. A pass at level 2 shows the wallet signs the right bytes. A level 2 failure caused by the wallet not offering `eth_signTransaction` does **not** show that it cannot approve. Privy's normal path, `eth_sendTransaction`, signs and sends in one step. In that case level 3 decides, and it runs inside the approved demonstration.

The send-based flow has already been rehearsed with a browser wallet on a local fork (`frontend/tests/agreement-fork.spec.ts`, passed). Privy's embedded wallet cannot be pointed at a local fork from production, because `NEXT_PUBLIC_ENABLE_FORK_TESTING=false`.

### Level 2: Check approval signing

1. Open https://nweta.vercel.app/login and sign in with the account whose wallet will be the approver.
2. Open the account menu (your initial, top right) and choose **Wallets**.
3. Under **Balances and signing**, find **Nweta account wallet (Privy embedded)** and choose **Check approval signing**.
4. Privy shows a signature request. Check that it says X Layer (196) and value 0, then approve.
5. You should see: *Passed: 0x… produced a valid sign-only approve(Intent, actor) payload for chain 196. Not broadcast.*

What is signed, and why it is harmless:

- **Target:** your own wallet address. The page first confirms that address has no contract code, so no contract is called.
- **Value and fees:** value 0; EIP-1559 transaction; gas 200,000; max fee 0.05 gwei; priority fee 1 wei; no access list.
- **Calldata:** `approve((recipient, 10000, 0, 0, 0x00…), you)`, the d8 account interface.
- **Nonce 4,000,000,000:** inclusion would first require about 4 billion earlier transactions from your wallet. That makes it impractical, not cryptographically impossible.
- **Never broadcast:** the page never sends it. Even if someone broadcast it and it were mined, it would be a zero-value call to your own code-free address.
- **Checked before a pass:** the page parses the signed bytes and checks type, chain, target, value, calldata, nonce, every gas field and the recovered signer.

Send me the address and the result line. That address becomes the human approver for Proposal A.

## Agent signer commands (you run these; the passphrase never leaves your terminal)

These use the published CLI (`@nweta/cli` 0.1.0 through `npx`). From the repository, `node protocol/cli.mjs …` does the same.

```powershell
npx @nweta/cli wallet create --out $env:USERPROFILE\nweta-agent   # hidden passphrase prompt; prints the public address only
npx @nweta/cli wallet address <keystore-file>                      # public address recorded in the keystore
npx @nweta/cli balance <agent-address>                             # OKB (gas) and USDC on X Layer
npx @nweta/cli gas-plan <agent-address> --payments 3               # OKB needed for acceptance and 3 payments
npx @nweta/cli inspect <agreement-account>                         # after Stage 3: exact terms at a pinned block
npx @nweta/cli accept-tx <agreement-account> <agent-address>       # unsigned acceptance transaction
npx @nweta/cli pay-tx <agreement-account> <agent-address> 0.01 --task 0x…   # unsigned exact payment plus simulation
npx @nweta/cli verify <tx-hash> <agreement-account>                # replay a decision from its receipt
```

Sign the transaction that `accept-tx` prints with your own tool, for example `cast send <to> <data> --keystore <keystore-file> --rpc-url https://rpc.xlayer.tech`. Only do this after Stage 3, during the approved stage.

**SDK and framework integrations:**

- **Payments:** `preparePayment` (`@nweta/policy-sdk/intent`) builds the exact unsigned payment and simulates it with `eth_call`. `decryptKeystore` (`@nweta/policy-sdk/wallet`) opens your keystore locally.
- **Agent frameworks:** in `@nweta/tools`, `policyGatedSigner` passes a transaction to your signer only after the hosted policy check permits it. Integrations: `@nweta/tools/openai` (OpenAI Agents SDK) and `@nweta/tools/langgraph`.
- **Where the key lives:** only in the keystore on your machine. Never put the key or its passphrase in Cloudflare, Vercel or an MCP configuration.

