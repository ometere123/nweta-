# ADR-001: protected account and recovery boundary

Status: implemented for code-ready test/demo scope; external X Layer validation remains required.

Nweta keeps the current fixed-vault composition for this MVP because the repository already contains a reviewed-shaped TapeOut boundary and no verified X Layer EntryPoint, bundler or paymaster addresses are present. The account owns a single USDC asset, derives authorization inputs on-chain and calls the TapeOut adapter before transfer. Arbitrary calls, allowances, module installation and upgrade paths are not exposed.

The account owner remains the only actor who can execute a payment or schedule policy changes. Trusted approval only writes an exact digest and cannot initiate a transfer. Recovery is a separate guardian-threshold flow with a 24-hour delay, cancellation, replay invalidation through nonce/policy version changes and a factory mapping update. Processor failure remains fail-closed; no emergency drain was added.

ERC-4337 is represented by a typed Worker adapter and deterministic test adapter, but live UserOperation submission is disabled until the actual X Layer EntryPoint, bundler, paymaster and signing rules are verified. Enabling live mode therefore remains an external activation gate, not a hidden fallback.
