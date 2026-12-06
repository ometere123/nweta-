// Verified X Layer mainnet registrations. Source: docs/stage-one-verification.json,
// produced by protocol/verify-stage-one.mjs from receipts. Only receipts verified on
// mainnet belong here; fork and simulation evidence never does.
export const explorerTx = (hash: string) => `https://www.okx.com/web3/explorer/xlayer/tx/${hash}`;

export const processor = "0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355";

export const mainnetCircuits = [
  {
    id: "38",
    name: "Duplicate Guard",
    role: "Rejects a payment the account has already seen unless it was cleared.",
    shape: "2 inputs, 1 output, 6 NAND",
    vectors: 4,
    hash: "0xb95acc36e1dec73821241e77c49582c8dd9f3dfd4c7527d898ab80c80afd744e",
    block: 77747024,
  },
  {
    id: "39",
    name: "Financial Brake",
    role: "Latches after a violation and blocks spending until the owner resets it.",
    shape: "2 inputs, 1 output, 1 LATCH, 9 NAND",
    vectors: 8,
    hash: "0x573dbd334c8de8e6c886b1385743f3bf7704c17c7a1b742c9d119fa946dc6a1f",
    block: 77747070,
  },
] as const;

export const verifiedAtBlock = 77747236;
