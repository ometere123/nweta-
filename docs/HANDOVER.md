# Engineering handover

## Current checkpoint

The shared-arithmetic account and paid API rehearsal were committed on main at `29b5a74b043bb768dc942c1bf43bd3756b5f2151`. Both workflows passed on that revision. Main commit `7b2a2558ac82172d0399bfb46605b0b1c300a20e` added agreement recovery controls and searchable native REF simulation. The pre-optimization release artifacts remain reproducible. The existing untracked local registration helper is outside this checkpoint.

- Implemented the 444-NAND exact sum-limit primitive, 157-NAND comparator, and 790-flattened-gate REF root with two output bits. The hardened account uses shared input bindings and records four replayable vectors per transaction. Recovery and closure continue to operate independently of the processor.
- Added OrderGuard proxy, beacon and implementation code-hash checks, factory provenance, same-processor REF checks, proof reader support, a gated agreement route and an unsigned artifact manifest.
- The localhost fork at block 77,698,498 passed registration, descriptor and account deployment, consent, protected human and agent settlement, approval-dependent settlement, denial, brake isolation, simulated implementation outage, revocation, lost-owner recovery, approver rotation, closure and late-deposit sweep. Twenty vectors replayed at payment receipt blocks. The release report records gas and limitations.
- `forge test -vv` passed 26 tests, including 256 shared-account fuzz cases and mutation checks for both root output bits and the next-state bit. `node --test protocol/*.test.mjs` passed 35. All 16 C01 vectors passed. Backend typecheck and eight tests passed. The arithmetic BDD verification remains in `node protocol/benchmark-widths.mjs`.
- A second local fork server completed the sequence with an actual HTTP seller using the custom `nweta-receipt` scheme and the same protected 0.20 USDC agent payment. Quote ceiling, same-purchase retry and cross-challenge replay rejection passed. Interfaces are exported from `protocol/x402.mjs`. MCP can inspect the operator-configured price only. Hosted seller auth, durable atomic storage, standard-facilitator interoperability and live publication remain release gates.

## Resume here

1. Inspect main and verify the exact commit’s workflow runs. Confirm historical replay via the browser against the fresh fork and verify real wallet execution end to end.
2. Verify the configured agreement, exact-intent approvals and recovery route using connected owner, agent, approver and guardian wallets on a fork. The route covers consent, revocation, reviewed payment entry, approval and revocation, guardian enrollment, replacement proposals, voting, cancellation and execution. Agreement creation and human voice/Pay integration remain incomplete.
3. Finish Studio, Library and developer distribution. Connect the verified custom receipt demonstration to durable seller storage and application evidence. The standard EVM exact scheme would require a separately reviewed settlement mechanism that preserves the account's policy gate.
4. Reconcile the signed-transaction limits, DeWEB/TapeKit quote and publication scope in the release budget. TapeSend remains pending. See [release gates](RELEASE-CANDIDATE.md).

No mainnet spending, signing or publication is approved. The original C01 bytes and six reserved NAND are unchanged. Keep the release on hold and use only PAPITO for Git authorship.
