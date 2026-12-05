# Nweta — hackathon delivery mandate

Status: competition-focused delivery. This is an explicit prioritization of the existing MVP, not a claim that deferred features are complete. Retain the product vision and security constraints in AGENTS.md. No production custody, no secrets in Git, and no unauthorized spending/broadcast. Deadline currently published as Dec 7 2026, 23:59 UTC (Dec 8, 00:59 WAT); check official event page for changes.

## P0: unblock actual TapeOut

The dedicated processor is optional under the event rules: https://web3.okx.com/xlayer/build-x-series. The 580a98f investigation found the current factory implementation differs from the old TAP record; createCPU eth_call reverted. Do not bypass that failed check or invent a circuit ID. A Nov 8 fee migration is reported, but actual ABI and fee denomination must be verified. Avoid createCPU entirely if a compatible existing processor can mint and register our exact circuit.

Candidate A: OrderGuard, 0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355, used by Fusebox and Forgeout. Candidate B: 0x9e2849c04a513fe64db07521cbe52d078d905c0e, used by LGtie. Neither is a verified Nweta deployment. Reference scripts (review, don't blindly execute):
- https://github.com/0xdopewilly/fusebox/blob/main/contracts/script/TapeOutFuses.s.sol
- https://github.com/davieslennox0/tapeout-forge/blob/main/scripts/tapeout.sh
- https://github.com/samuel025/Lgtie

From repository root, with Foundry installed:
```bash
bash scripts/tapeout-preflight.sh
PROCESSOR=0x9e2849c04a513fe64db07521cbe52d078d905c0e bash scripts/tapeout-preflight.sh
# Optional public deployer address only, not private key:
DEPLOYER=0xYOUR_PUBLIC_ADDRESS bash scripts/tapeout-preflight.sh
```
This helper performs only RPC reads, verifies factory registration and processor/transistor relationship, prints raw fee/supply values. It is not a current live fee verification by itself. If call signatures fail, inspect the current official app ABI and implementation, do not force execution. No script output is evidence until actually run.

1. Verify processor identity, implementation/beacon, remaining supply >= missing NAND, mint ABI and denomination, tape-out fee and current wallet balance. Check exact fees, gas, and token approvals; if legacy OKB payable path is confirmed, simulate mint from the real public deployer. If new fee token is required, determine the real fee token contract and exact allowance. Do not assume historical fees.
2. Rehearse mint of six NAND (minus existing balance), then tapeout(bytes,uint32,uint32) with exact circuits/authorization.json netlist and dimensions (4,1), on a local X Layer fork; no live broadcast. Check emitted ID, owner, netlist, all 16 vectors.
3. Present owner with exact transaction targets, calldata, fee denomination, gas, total cap and any remaining risks. Only after explicit broadcast authorization, sign via local encrypted keystore or wallet. No raw private key. Record actual receipt and circuit ID.
4. Re-read deployed circuit with PROCESSOR=<verified address> CIRCUIT_ID=<emitted ID> bash scripts/tapeout-preflight.sh. Verify all 16 vectors before setting configuration. Deploy the existing adapter/factory after separate approval. If genuine registration is not possible, present the honest read-only TapeOut proof path and disclose that live protected settlement is not implemented/deployed. Do not call an unrelated circuit Nweta's policy.

## P0: one complete accessible payment
Existing product is sufficient to narrow rather than rewrite. Keep voice and touch converging on the same review. English first; supported speech only. Use a clearly labeled demonstration account controlled by builder, not public deposits. Prefer one successful small demo transfer, one over-limit rejection, one guardian-required example with bound approval if feasible. Verify balances/receipt and chain hashes. If a rejection is only eth_call, label it as such. No real customer funds, no claim of production-readiness.

## P1: judge experience and evidence
- Deploy a polished mobile-first public demo (Vercel); private backend (Cloudflare Workers) only as needed for actual demo; Supabase if required. Keep unused providers disabled and clear error states. Credentials handled separately by owner.
- No-wallet judge path for real read-only TapeOut circuit vectors, with plain explanation and explorer links; demo mode visibly separate from live. Use actual circuit metadata, no fake statistics.
- Record a 2–3 minute video: 0:00–0:25 user problem; 0:25–1:10 voice or touch payment review; 1:10–1:45 blocked/approval decision; 1:45–2:15 real X Layer receipt and TapeOut proof; 2:15–2:45 business opportunity, limits and close. Adjust to official submission format.
- Provide repository and live URL, actual circuit address/ID, factory/adapter addresses, transaction hashes, tests, short architecture diagram, honest limitations. Explain how it differs from agent wallets: human autonomy and accessible comprehension. No assertion of customer validation without evidence.
- Document commercial hypothesis briefly: optional family safeguards/financial infrastructure services; basic accessibility not paywalled. Validate with actual user feedback if possible, not fabricated testimonials.
- Defer ERC-4337 sponsorship, broad localization, complete durable notifications/indexing and full visual redesign unless directly blocking the demo. Do not remove existing features or bypass security to gain time. Preserve unfinished business backlog for post-event.

## Acceptance for this submission
A real processor/circuit registration and vector verification, verified small self-controlled demonstration of payment and rejection, accessible and clear public demo, source and evidence links, short demo video and submission. If any is blocked, label the limitation precisely. The full commercial acceptance and independent security review remain unchanged and are not claimed. The judges decide outcomes; no guarantee of winning.
