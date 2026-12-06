# Stage 3 wallet allocation and minimal demonstration budget

Status: **proposal only. Stage 3 is not approved.** Nothing here authorizes signing, funding or broadcasting.

Derived from `contracts/src/NwetaPolicyAccount.sol` and `contracts/src/GuardianRecovery.sol` (frozen d8 bytecode), checked read-only against X Layer mainnet on 2026-12-06:

- Deployer `0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710`: next nonce **10**, balance **0.002595550766993536 OKB**, **0 USDC**.
- USDC `0xB6CEceAB302E2E4948951eE7843FC24E92933061` (symbol USDC, 6 decimals).
- Gas price at check: 0.020000001 gwei.

## Contract rules that decide the allocation

| Rule (source) | Consequence |
|---|---|
| `constructor`: `msg.sender == o` | The account owner **must be the deployer**. A Privy wallet cannot be substituted as owner of this deployment. |
| `constructor`: `o != a`, `o != g`, `a != g` | Owner, agent and approver are three distinct addresses. |
| `accept(terms)`: only `agent` | The agent signer must send its own transaction: it needs OKB. |
| `approve(intent, actor)`: only `approver` | The approver sends a transaction per approval: it needs OKB. |
| `execute`: only `owner` or `agent`; the agent may pay only `agentRecipient` with `taskScope` | Every agent payment, including x402, goes to the single payout recipient. That recipient is therefore also the x402 seller's address. |
| `_validGuardian`: not owner, agent, approver or the account | Guardians are extra distinct addresses. |
| `scheduleRecovery`: replacement ≠ agent or guardian; replacement approver ≠ replacement, agent or guardian | Recovery needs two more distinct addresses. |
| Recovery: 7-day window, 1-day delay after the threshold; `executeRecovery` revokes the agent | A mainnet recovery would end the agent demonstration and cannot complete in under a day. **Rehearse it on a fork only.** |
| `close()` only after `ends` | The remaining USDC stays in the account until the agreement ends. A shorter term returns it sooner. |
| `revoke()` is permanent for the agent (`accept` and `resetAgentBrake` require `!revoked`) | Revocation is the last agent step. |

## Allocation

| Role | Purpose | Reuse existing? | Distinct? | Privy? | Local signer? | OKB | USDC | Needed before submission |
|---|---|---|---|---|---|---|---|---|
| Deployer / owner | Deploys the descriptors and account, funds the account, makes human payments, resets the brake, configures guardians | **Yes**: the existing deployer (required by the constructor) | Yes | No | Yes (existing encrypted keystore) | Holds 0.0026; the rehearsed full-sequence ceiling is 0.00325, so **top up 0.001** | **0.50** must be sent to it before funding | Yes |
| Approver | Human sign-off for payments above the threshold | New | Yes | **Recommended**: the owner's Privy embedded wallet shows human approval | No | 0.0002 | 0 | Yes |
| Agent signer | Accepts the terms and makes agent and x402 payments | New | Yes | **No**: headless agent | **Yes**: a dedicated keystore on the agent's machine | 0.0015 | 0 | Yes |
| Payout recipient / x402 seller | The only address the agent may pay; the seller verifies receipts against it | New receive-only address (any wallet the owner controls) | Yes (avoid reusing the approver, for clarity) | Optional | No | 0 | 0 | Yes |
| Guardian 1 and Guardian 2 | Recovery votes | New | Yes | Optional | Yes | 0 on mainnet (fork only) | 0 | No: fork rehearsal |
| Recovery owner and recovery approver | Replacement authority | New | Yes | Optional | Yes | 0 on mainnet (fork only) | 0 | No: fork rehearsal |

That is **three new addresses** for mainnet (approver, agent, payout). Guardians and recovery addresses are needed only if the owner later wants `configureRecoveryGuardians` on mainnet; that is one cheap owner transaction, and the lifecycle itself stays on a fork.

## Agreement terms (exact micro-USDC)

| Term | Proposed | Micro-USDC | Check |
|---|---|---|---|
| Account funding | **0.50 USDC** (1.00 also works) | 500000 | 0.22 is spent, 0.10 reserve, rest returned by `close()` |
| Daily budget | 1.00 | 1000000 | cap ≤ budget ✓ |
| Maximum single payment (cap) | 0.20 | 200000 | cap + reserve fits uint32 ✓ |
| Minimum reserve | 0.10 | 100000 | amount + reserve ≤ balance at every step ✓ |
| Approval threshold | 0.10 | 100000 | 0.15 needs approval, 0.20 is still under the cap ✓ |
| Agent allowance | 0.30 | 300000 | the agent spends 0.04 ✓ |
| Term | starts at deployment − 60 s, ends after **3 days** (7 also valid; funds stay locked until the end) | unix seconds | starts < ends, ends > now ✓ |

## Demonstration sequence (rehearse on a fork first)

O = owner, A = agent, G = approver, P = payout recipient, T = task hash.

| # | Actor | Call | Expected decision | USDC moved | Brake after |
|---|---|---|---|---|---|
| 1 | O | `USDC.transfer(account, 500000)` | — | 0.50 into the account | — |
| 2 | A | `accept(terms)` | Accepted event | 0 | — |
| 3 | O | `execute(P, 20000)` | Paid | 0.02 | O off |
| 4 | A | `execute(P, 30000, T)` | Paid | 0.03 | A off |
| 5 | A | x402: `execute(P, 10000, T)`: the **same agreed taskScope T** (any other task hash fails delegation and latches the agent brake). The seller's challenge and resource are bound off-chain by the receipt-attribution and Supabase redemption record keyed to this transaction hash, not by the task hash | Paid; seller verifies the receipt | 0.01 | A off |
| 6 | A | repeat of #4 within 1 hour | **Refused (repeat)**: the event is recorded, the nonce is consumed, no brake | 0 | A off |
| 7 | O | `execute(P, 150000)` with no approval | **Refused (needs approval)**: no brake | 0 | O off |
| 8 | G | `approve(intent at O's next nonce, O)` | Approved event | 0 | — |
| 9 | O | `execute(P, 150000)` | Paid | 0.15 | O off |
| 10 | O | `execute(P, 210000)` | **Refused (over cap)**: violation, brake latches | 0 | **O on** |
| 11 | O | `execute(P, 10000)` | **Refused (brake held)** | 0 | O on |
| 12 | O | `resetBrake()` | BrakeReset | 0 | O off |
| 13 | O | `execute(P, 10000)` | Paid | 0.01 | O off |
| 14 | A | `revoke()` | Revoked | 0 | — |
| 15 | A | `execute(...)` | **Genuine revert** (`Unauthorized`): no decision event survives, so it is shown as a reverted transaction | 0 | — |

Refused requests at #6, #7, #10 and #11 are **mined transactions that emit `DecisionProof` and `PaymentDecision(paid=false)`**, not reverts. They cost gas and update nonces and brake state.

Totals: **0.22 USDC paid**, 0.28 USDC left for `close()` after the term ends. Lowest balance before the 0.15 payment is 0.44, above amount + reserve (0.25).

## Rehearsed gas (fresh mainnet fork at block 77,785,365, 21 transactions, all postconditions asserted)

Run: `anvil --fork-url https://rpc.xlayer.tech --fork-block-number <block> --port 8547`, then `node protocol/rehearse-demo.mjs 8547 <block> [agent approver payout]`. Results are in [fork-demo-rehearsal.json](fork-demo-rehearsal.json). This is fork evidence, not mainnet evidence.

| Participant | Transactions | Gas used | Expected at base fee 0.02 gwei | Ceiling (gas limit ×1.2, max fee 0.05 gwei) | Fund |
|---|---|---|---|---|---|
| Owner / deployer | 15: 7 deployments, funding, 6 executes, resetBrake | 53,676,487 | 0.00107353 OKB | **0.00324832 OKB** | Holds 0.00259555. **Top up 0.001 OKB** so the full ceiling is covered (shortfall at ceiling 0.00065277) |
| Agent | 5: accept, 3 executes, revoke | 18,429,997 | 0.00036860 OKB | 0.00111828 OKB | **0.0015 OKB** |
| Approver | 1: approve | 55,731 | 0.0000011 OKB | 0.0000033 OKB | **0.0002 OKB** |
| Payout recipient | 0 | — | — | — | none |
| External USDC funder → owner | 1 USDC transfer of 0.50 (paid by whoever sends it) | ~57,000 | negligible | — | separate funding step |

Each `execute` costs about 6.1M gas, because five circuit runs and the descriptor closure are verified inside the transaction. Refused executes cost the same as paid ones. Results: **0.22 USDC paid** to the payout recipient, **0.28 USDC** left in the account, and an `eth_call` after revocation confirmed the revoked agent's execute reverts (not broadcast). The x402 step uses the agreed taskScope.
## Owner actions needed for Phase B

1. Send me the **public addresses only** of the approver (the Privy embedded wallet, after signing in at nweta.vercel.app once Privy is configured), the agent signer and the payout recipient.
2. Create the agent signer locally, never in chat: `cast wallet new` and then `cast wallet import nweta-agent --private-key …` typed by you in your own terminal (or `cast wallet import nweta-agent --interactive`). Keep the keystore on the agent's machine; the hosted API and MCP never hold it.
3. Acquire 0.50 USDC on X Layer into the deployer, 0.001 OKB top-up for the deployer, 0.0015 OKB for the agent and 0.0002 OKB for the approver (rehearsed figures above). **Do not fund before Stage 3 is approved.**
4. Approve the regenerated exact proposal (`protocol/prepare-stage-three.mjs` with the real roles), which still requires its own fork rehearsal and ceiling.
