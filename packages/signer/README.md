# @nweta/signer

This is the restricted local signer for a Nweta agent on X Layer (chain 196).

You, the operator, unlock the agent's encrypted keystore at a hidden prompt in your own terminal. That starts one session with limits on spending, gas and duration. During the session the signer will sign only three things, all for one pinned agreement account:

- `accept(pinnedTerms)`.
- `execute(intent)` paying the agreement's fixed payout recipient under its accepted `taskScope`.
- The exact x402 receipt-attribution message for the one resource you allowed.

An AI agent never sees the key or the passphrase. It can only ask the session, through the MCP server or the client below. It cannot choose the recipient, task, account, chain or gas, and it cannot request arbitrary transactions or messages.

```powershell
# 1. Your terminal: start a session (hidden passphrase prompt; Ctrl+C stops it at once)
npx @nweta/signer start --keystore <agent.json> --account <agreement> --terms <0xTERMS from nweta inspect> `
  --max-total 0.04 --max-payment 0.03 --max-gas-okb 0.0015 --duration 3600 `
  --x402-resource https://nweta-api.delealufejoel.workers.dev/v1/x402/report --x402-buyer-token-file <token-file>

# 2. Your agent client: add the restricted MCP server (no key, no passphrase, no token in its config)
claude mcp add nweta-signer -- npx -y @nweta/signer@0.1.0 mcp
```

## What every request checks, immediately before signing

- **Chain and account:** the chain is 196. The account and terms hash are the ones you pinned. The keystore address is the agreement's agent.
- **Agreement state:** accepted and not revoked or closed, inside its validity window, and the agent brake is not latched.
- **Amounts and nonce:** the amount is exact micro-USDC, within the agreement cap, the remaining agent allowance and the session's per-payment and total limits. The agent nonce is fresh, and the agent address has no pending transaction.
- **The transaction:** the calldata is built by the signer from on-chain state, never taken from the caller. It uses a deadline of 300 s, zero value, and gas and fee ceilings within the session budget. An `eth_call` simulation must show `paid = true`, otherwise nothing is signed.
- **After signing:** the signer decodes its own signed transaction and checks every field against the request. It broadcasts once and journals the result. It checks the receipt's `PaymentDecision` (actor, recipient, amount), counts the decision proofs, and returns a `nweta verify` command.

## Failure handling

| Situation | What the signer does |
| --- | --- |
| Concurrent requests | Only one runs at a time. The other is refused. |
| Repeated request | The same idempotency key returns the first result. |
| Lost response after broadcast | The signer looks the transaction up by hash and does not resend it. |
| Broadcast outcome unknown | The session locks until you run `nweta-signer resolve` after checking the explorer. |
| Stop | `Ctrl+C`, `nweta-signer stop`, deleting the session file, or expiry. |

The session file (port and a random token) and the journal live in `%LOCALAPPDATA%\Nweta` (Windows) or `~/.local/state/Nweta`. Only your user can read them. The token is local only; requests carrying a browser `Origin` are refused.

Fork acceptance: 37 checks in `test/signer.fork.mjs`. They cover the allowed payment; wrong recipient, task, amount, account and chain; a stale nonce; a pending transaction; concurrency; lost and dropped broadcasts; expiry; revocation; the x402 lifecycle; replay; and the MCP surface.

Not audited.
