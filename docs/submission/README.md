# Nweta: TapeOut submission

**Money on your terms.** A human and an agent agree on fixed-term spending rules. Every payment decision is computed by TapeOut circuits on X Layer mainnet, and anyone can replay it.

- Judge entry (no wallet, no payment): https://nweta.vercel.app/judge
- Live circuits: https://nweta.vercel.app/circuits
- API: https://nweta-api.delealufejoel.workers.dev/v1/circuits

## What is real
| Kind | Evidence |
|---|---|
| Live on mainnet | Circuits 38–43 are registered and owned by the deployer. Their receipts are in [xlayer-mainnet.json](../xlayer-mainnet.json), verified by [stage-two-verification.json](../stage-two-verification.json). The /circuits page calls them read-only. |
| Fork-rehearsed | Stage 3 account deployment and DeWEB publication ([deweb-root-rehearsal.json](../deweb-root-rehearsal.json)). |
| Not yet live | The policy account, USDC settlement, x402 and DeWEB hosting. No settlement has occurred. |

The architecture has 312 NAND gates and 1 LATCH across six circuits. Root 43 composes, through native REF, the brake (39), four 8-bit sum blocks (40), two exact 32-bit time comparators (42) and the duplicate guard (38). That gives one decision, `paymentAllowed`, plus a persistent brake state. Amounts are exact micro-USDC integers with no floating point.

## Demo script (about 3 minutes)
1. **/judge, 0:00–0:30.** Introduce the problem: agents need spending authority without custody, and policies that can be checked.
2. **The agreement, 0:30–1:00.** Show the fixed-term terms: budget, cap, allowance and time window. The AI drafts, the human reviews, and only the human authorizes.
3. **/circuits, root 43, 1:00–1:45.** Use the defaults: used 0.9 USDC, amount 0.1, allowance 1.0. Evaluate on mainnet: **allowed**, with the block number shown. Change the amount to 100001: **refused**. Open the explorer link to the registration.
4. **Brake, 1:45–2:15.** Evaluate circuit 39 with a violation: the next state latches, and spending stays stopped until the owner resets it.
5. **Evidence, 2:15–2:45.** Show the kinds-of-evidence list and point out what is live and what is not: settlement is not deployed.
6. **Developers, 2:45–3:00.** Show the public evaluate API and the replayable inputs.

## Video storyboard
| Shot | Screen | Voice-over |
|---|---|---|
| 1 | Landing hero | "Money on your terms." |
| 2 | Judge: problem | Agents spending without limits |
| 3 | Agreement review | Explicit human authorization |
| 4 | Root 43 evaluation (screenshot `desktop-mainnet-root-evaluation.png`) | A live mainnet decision |
| 5 | Amount +1 refused | Exact arithmetic, no rounding |
| 6 | Brake latch | One violation stops everything |
| 7 | Explorer registration | Anyone can verify |
| 8 | Evidence list | Honest status: settlement is next |

## Screenshots
`screenshots/` holds production captures at 1440×900 and 390×844, taken from https://nweta.vercel.app by `frontend/tests/submission-capture.spec.ts`.
