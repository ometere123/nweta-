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
- **The transaction:** the calldata is built by the signer from on-chain state, never taken from the caller. It uses a deadline of 300 s and zero value. An `eth_call` simulation must show `paid = true`, otherwise nothing is signed.
- **Every fee component:** the ceiling is gas × maxFeePerGas plus the X Layer L1 data fee bound and the operator fee bound, both read from the GasPriceOracle (`0x4200…000f`). If the oracle cannot be read, nothing is signed. The full ceiling is reserved against the session gas budget until the receipt shows the actual cost (execution, `l1Fee` and operator fee). A cost above the ceiling locks the session.
- **After signing:** the signer decodes its own signed transaction and checks every field against the request: type 2, chain, target, calldata, value, nonce, gas, maxFeePerGas, priority fee of 1 wei, no access list and the recovered sender. It broadcasts once and journals the result. The receipt must belong to that hash, sender and account and sit in a canonical block. It checks the `PaymentDecision` (actor, recipient, amount), counts the decision proofs, and returns a `nweta verify` command.

## Failure handling

| Situation | What the signer does |
| --- | --- |
| Concurrent requests | Only one runs at a time. The other is refused. |
| Repeated request | The same idempotency key returns the journaled result, in this or a later session. A key is bound to one kind of operation. |
| Lost response after broadcast | The signer looks the transaction up by hash and does not resend it. |
| Broadcast outcome unknown | The session locks. The amount and the full gas ceiling stay counted against the session. On restart, or with `nweta-signer reconcile`, the signer checks the chain. A transaction it finds mined is verified against a canonical block and completed. A transaction never included, whose nonce is still unused, is closed: any later transaction takes that nonce, so the abandoned signature can never also be mined. Anything else stays locked until you check the explorer and run `nweta-signer resolve` with the session stopped. |
| x402 interrupted | The offer (challenge, resource, price, recipient, account, actor) and the payment are journaled under the idempotency key. `buy_x402_resource` or `resume_x402_purchase` with the same key redeems the existing payment. `resume` never pays. Fork-tested at six interruption points. |
| Stop | `Ctrl+C`, `nweta-signer stop`, deleting the session file, or expiry. New requests are refused at once. A request already signing finishes its broadcast, receipt and journal entry before the key is dropped. |

## Files, roles and journal

All of these live in `%LOCALAPPDATA%\Nweta` (Windows) or `~/.local/state/Nweta`:

- `signer-session.json`: port and the agent token. Agent tools use this file.
- `signer-operator.json`: the operator token. Only `stop`, `revoke` and `reconcile` accept it, and the MCP server is never given it.
- `signer-journal-<account>.log`: the journal.

Each file is created exclusively. A second session is refused while the first is live. A stale file left by a dead process is replaced. Each file is restricted to your user before anything is written to it, and the restriction is read back: the Windows ACL must list only you, and POSIX mode must be 0600. If the restriction cannot be applied or confirmed, the session does not start.

The journal is hash-chained: each entry carries the SHA-256 of the previous line. A broken chain stops the session from starting. It records hashes, nonces, fee bounds and results. It never records the key, the buyer token or attribution signatures.

## Trust boundary

The signer separates the **model's tools** from the key. It does not separate **your operating-system user** from the key.

- Any process running as your user can read both token files, talk to `127.0.0.1` and, with enough effort, read the signer's memory.
- Nothing here gives cryptographic isolation from other software on the same account.
- For a real agent, run the agent client in a dedicated OS account, container or VM that cannot read `signer-operator.json` or your keystore, and give it only `signer-session.json`.
- Keep the session's limits as small as the task needs. The agreement's on-chain cap, allowance, repeat rule and brake still apply whatever happens locally.
- A journal hash chain detects edits, but not someone with your account deleting or rewriting the whole file.

Fork acceptance: `test/signer.fork.mjs`. It covers:

- the allowed payment, and the wrong recipient, task, amount, account and chain;
- a stale nonce and a pending transaction;
- concurrency;
- lost and dropped broadcasts;
- unbounded-fee refusal and the signed-type check;
- exclusive sessions, verified ACLs, operator-only routes and a tampered journal;
- x402 interruption at six points, with no repayment;
- stop while busy, expiry and revocation;
- the x402 lifecycle, replay, and the MCP surface.

Not audited.