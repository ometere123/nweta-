# Nweta | X Layer TapeOut Accelerate

**Money on your terms**

Nweta gives a person and an agent a shared financial agreement with exact spending terms. The person reviews a USDC payment by voice or touch. The agent accepts a specific recipient, task, allowance and expiry. TapeOut evaluates the policy on X Layer and the account emits the inputs and state needed to replay its decision.

The initial audiences are people who want accessible payment review and developers who need enforceable limits for delegated spending. The commercial hypothesis is optional family safeguards and developer integration services, with basic accessibility available to everyone. This hypothesis needs user validation.

## Demo recording outline

Use `/judge` as the entry point. It identifies demo and fork evidence and links all eight surfaces, including receipt replay and the developer example. Capture the connected-wallet fork footage separately and label its network on screen. Keep the published DeWEB link and mainnet settlement receipts blank until verified. The TapeSend implementation mismatch is documented in [deployment economics](DEPLOYMENT-ECONOMICS.md).

Use the accepted flat flagship for release footage and receipt verification. The [hierarchical arithmetic investigation](HIERARCHICAL-REF.md) can illustrate the trade-off between registration cost and bounded execution. Keep experimental fork registrations separate from the release sequence and any eventual mainnet IDs.

- **0:00–0:25** Show the problem with reviewing an unfamiliar wallet transaction and introduce the shared voice and touch flow.
- **0:25–1:10** Speak a payment instruction, check the recipient and USDC amount, then authorize explicitly. Show the touch path as an alternative.
- **1:10–1:45** Show an over-limit rejection, then explain when trusted approval is needed and how it binds to the specific payment. Label any simulated example on screen.
- **1:45–2:25** Show the receipt and explorer evidence when available. Explain what the TapeOut circuit checks and show its verification results. Identify the network and whether the evidence came from a fork.
- **2:25–2:50** Describe the audience, commercial hypothesis and builder-controlled demo scope.

## Evidence to attach before submitting

- Judge access URL, repository commit, and video under three minutes.
- OrderGuard processor address, actual circuit ID from the mainnet receipt, and results for all 16 inputs.
- Adapter and account factory addresses, builder-controlled payment receipt, and evidence of rejection with its execution mode labeled.
- Describe what was added during the event and distinguish the registration rehearsal from any live transactions.

The registration rehearsal used an X Layer mainnet fork at block `77687480`. Both mint and tape-out executed on that fork. Circuit `35` in the fork receipt is rehearsal evidence only. Mainnet circuit publication, public judge access, live settlement footage and submission remain pending.

## Registration rehearsal evidence

The official factory registered OrderGuard (`0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355`). Its circuit implementation was `0x977f217887E085D298Cb3819cDAD5A0ee35F29B2`, and its transistor implementation was `0x265bf10faB9ddEC0eE0A649C6B9DB845f1b9a06b`. Both are behind beacons. The fork accepted two native OKB transactions from the impersonated public deployer.

| Call | Target | Value | Estimated gas | Fork gas used |
| --- | --- | ---: | ---: | ---: |
| `mint(0, 6)` | `0x8e71FC45ff47E5a7bA1ad2960793ebAdD2739D9e` | 0.00126 OKB | 92,347 | 86,399 |
| `tapeout(netlist, 4, 1)` | OrderGuard | 0.00130 OKB | 246,369 | 236,040 |

The fork charged 0.002565134488923172 OKB including execution gas. Both calls succeeded without token approvals. The tape-out receipt showed the six NAND burn and circuit mint to the deployer. Preflight confirmed the exact bytes, `(4,1,0,6)` and all 16 outputs. Netlist keccak256 is `0x086aba74846eab0b2770a1066874488aef6e2c75d34add67e580c4c7d3288188`. The existing Forge deployment script passed both constructors on the same fork with an estimated 3,497,233 gas.

[Official judging and submission criteria](https://web3.okx.com/xlayer/build-x-series)

## Judging criteria

| Criterion | Evidence to show |
| --- | --- |
| User value and commercial potential | Accessible review alongside a bounded delegation workflow. Explain the integration-services hypothesis. |
| Innovation | Mutually accepted terms and stateful financial protection with exact replay evidence. |
| Ecosystem integration | Read the REF child IDs and the TapeOut output on the same chain as settlement. Label fork footage. |
| Product readiness and experience | Demonstrate permission, payment, denial and replay from the judge’s point of view. |
| Video | Use the timed outline and finish in under three minutes. |
