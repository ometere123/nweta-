// The controlled mainnet financial demonstration (Proposal B). Historical record only.
// Sources: docs/DEPLOYMENT-JOURNAL.md, docs/SUBMISSION-EVIDENCE.md and docs/proposal-b-agent/replay-summary.txt.
export const agreementAccount = "0xa10Ee1fDCB412e5e5B65C79644A1FAA248E741e2";
export const explorerAddress = (a: string) => `https://www.okx.com/web3/explorer/xlayer/address/${a}`;
export const repoBlob = "https://github.com/ometere123/nweta-/blob/main";
export const repoTree = "https://github.com/ometere123/nweta-/tree/main";
export const tapekitUrl = "https://43-2-272.tapekit.org/proof";
export const packages = ["policy-sdk", "cli", "mcp", "tools", "signer"] as const;

/** Signed by, action, result, transaction. In order. */
export const receipts: [string, string, string, string][] = [
  ["Owner", "Funds the agreement with 0.50 USDC", "funded", "0x146e140d1852c4c5f145846933199d7541fb1edf8fda59de097ccdb8b9beb827"],
  ["Agent (Claude Code)", "Accepts the exact terms", "accepted", "0xe848731d32e37384798de920582d524ab14afc54ba046b4140caf48e09683b6c"],
  ["Owner", "Pays 0.02", "paid", "0x17a6753b463ad0b1cec6612acbfd825c0b19b407c5c79dc6b5cc27dcc348757b"],
  ["Agent (Claude Code)", "Pays 0.03", "paid", "0xe5e1d24311869fa1dc8ad46b5fa92e1f418fc74b40eef61112315b1217ee2abb"],
  ["Agent (Claude Code)", "Buys one x402 resource for 0.01", "paid, redeemed once", "0x280c515276912832a8a31ee79ae7c0cb3216b30f6524b6d769a40058d66b18c5"],
  ["Owner", "Tries 0.15 without approval", "refused", "0x5c226b940435ffe3df50947c14aaef8f7d42817917facd372a5fa8b475144c91"],
  ["Human approver (Privy)", "Approves that exact 0.15 intent", "approved", "0xe4504f36fd13159baed523b387a56b2816a72ea47e8d85099041fe3e3a403752"],
  ["Owner", "Pays the approved 0.15", "paid", "0xb38c56a702adbe778dc34cba997c9b343f1290fc7226ea8b649bb3a4feed4ced"],
  ["Owner", "Tries 0.21, over the 0.20 cap", "refused, owner’s brake latched", "0xdd8fda38429408ad5118cede4966d691d81acea3d14e8fd7aa953d0f36e0d350"],
  ["Owner", "Tries 0.01 while latched", "refused", "0x969909c1f8a3eb16ae2b77c5f315ffdb6b8c51a8468acb78af2fa22cc09e4c04"],
  ["Owner", "Resets the brake", "reset", "0x23543b7f64b0b2a43da3bfe50029f81a680559b7dac9f5c76fc23d93651b3843"],
  ["Owner", "Pays 0.01 after the reset", "paid", "0xe44ca657e34d9a41ca03eb25cb1721fce69bb0d24adc998623b72711bd7650b0"],
  ["Agent key (operator command)", "Revokes the agent’s authority", "revoked", "0xd31a6012b819a05ef9a6264a5390474cc2684c7a2d14022c4ecb7ed7bec473ec"],
];

/** Historical demonstration figures. Not customer adoption. */
export const figures: [string, string][] = [
  ["6", "TapeOut circuits registered (38–43)"],
  ["13", "mainnet demonstration transactions"],
  ["8", "payment decisions: 5 paid, 3 refused"],
  ["32/32", "circuit evaluations replay identically"],
  ["0.22", "USDC settled of 0.50 funded"],
  ["7", "TapeSend notices, each digest verified"],
  ["5", "npm packages published at 0.1.0"],
];

export const shortHash = (h: string) => h.slice(0, 10) + "…" + h.slice(-4);
