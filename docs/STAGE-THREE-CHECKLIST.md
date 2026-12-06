# Stage 3 preparation checklist (NOT APPROVED)

Proposal: [xlayer-stage-three.json](xlayer-stage-three.json), preserved unchanged.
- Six descriptors are deployed at deployer nonces 10–15.
- `NwetaPolicyAccount` is deployed at nonce 16.
- Descriptor maximum: 0.0010074485 OKB. Expected cost: 0.000335816 OKB.
- The deployer nonce is **10**, verified 2026-12-06.

All addresses must come from verified deployment receipts, not from predictions. Any deployer transaction before Stage 3 invalidates every predicted address, and the proposal must then be regenerated.

## Constructor inputs (`NwetaPolicyAccount`)
`(owner, agent, approver, token, Config, taskHash, payoutRecipient, circuits[5])`
- **owner** = `msg.sender`, which is the deployer `0x13f0a2d6…3710`. Owner, agent and approver must all differ.
- **agent**: the agent's signing address. It must not be the owner.
- **approver**: a second human key that approves above-threshold intents.
- **token**: USDC on X Layer, `0xB6CEceAB302E2E4948951eE7843FC24E92933061`.
- **Config** (seven uint32 values, in micro-USDC or unix seconds): `budget, cap, reserve, approvalThreshold, allowance, starts, ends`. Constraints:
  - `cap ≤ budget`
  - `cap + reserve` fits in uint32
  - `allowance > 0`
  - `starts < ends`
  - `ends` is in the future at deployment
- **taskHash**: keccak256 of the written task scope. It must not be zero.
- **payoutRecipient**: the only address the agent may pay.
- **circuits[5]**: the shared descriptors taken from the Stage 3 receipts. Slot 3 is zero, which is the shared-arithmetic mode.

Recovery guardians are set afterwards with `configureRecoveryGuardians(address[],threshold)`. That is a separate owner transaction, outside the Stage 3 ceiling. It needs two guardians and a replacement owner and approver.

## Recommended demonstration configuration
| Field | Value |
|---|---|
| budget | 5,000,000 (5 USDC) |
| cap (per payment) | 1,000,000 (1 USDC) |
| reserve | 500,000 |
| approvalThreshold | 250,000 (above this, the approver must sign) |
| allowance | 2,000,000 delegated to the agent |
| starts / ends | deployment time → +7 days |
| task scope | "Pay the agreed research vendor for summaries, up to 2 USDC this week" |

Demonstration USDC is **2 USDC** funded to the account after deployment. That covers one allowed payment, one refused over-limit attempt (which costs nothing), and spare.

Gas balances: about 0.001 OKB each for the agent and the approver, for signing-related transactions if any are sent on-chain. The deployer needs no top-up for the Stage 3 maximum (0.0010074485 OKB against a 0.0025955 OKB balance), but the account row's gas must be re-estimated once its real arguments are known.

## Owner must supply before approval
1. Agent, approver and payout addresses (all owner-controlled for the demo), plus two guardians and a recovery replacement.
2. The final Config values and the task-scope text.
3. Regenerate: `node protocol/prepare-stage-three.mjs <port> <block>` with the real arguments. Then review the calldata and the ceiling, and give explicit approval of that exact proposal.

## DeWEB (prepared, not approved)
- A fork rehearsal at block 77,759,812 published the policy lab into the container for root **43**: [deweb-root-rehearsal.json](deweb-root-rehearsal.json).
  - Container: `0x2a9dfb568641B6Ae29957571D4450b2faC0928E9`
  - Name: `43.2.272.tape`
  - Size: 34,199 bytes in 6 transactions
- **Exact maximum: 0.08051817225 OKB.** That is the open fee of 0.08 OKB plus a gas maximum of 0.00051817225 OKB. The monthly bind fee was 0 at the fork.
- The deployer holds 0.0025955 OKB, so publication would need about **0.078 OKB** of additional funding.
- The container was not opened or funded. TapeSend stays gated, and the provenance checks are unchanged.
