// Verified X Layer mainnet registrations. Sources: docs/stage-one-verification.json and
// docs/stage-two-verification.json, produced by the stage verifiers from receipts. Only
// receipts verified on mainnet belong here; fork and simulation evidence never does.
export const explorerTx = (hash: string) => `https://www.okx.com/web3/explorer/xlayer/tx/${hash}`;

export const processor = "0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355";

export const mainnetCircuits = [
  {id:"38",stage:1,name:"Duplicate Guard",role:"Rejects a payment the account has already seen unless it was cleared.",
    shape:"2 inputs, 1 output, 6 NAND",vectors:4,hash:"0xb95acc36e1dec73821241e77c49582c8dd9f3dfd4c7527d898ab80c80afd744e",block:77747024},
  {id:"39",stage:1,name:"Financial Brake",role:"Latches after a violation and blocks spending until the owner resets it.",
    shape:"2 inputs, 1 output, 1 LATCH, 9 NAND",vectors:8,hash:"0x573dbd334c8de8e6c886b1385743f3bf7704c17c7a1b742c9d119fa946dc6a1f",block:77747070},
  {id:"40",stage:2,name:"Sum-limit block",role:"Adds and compares one 8-bit slice of exact micro-USDC with carry.",
    shape:"26 inputs, 2 outputs, 116 NAND",vectors:26,hash:"0x2d984f982b2e441b3c818694f760b2aae95eb5d72e73d90e9db0ea38634f629f",block:77753427},
  {id:"41",stage:2,name:"Sum-limit wrapper",role:"Checks used plus amount within a 32-bit limit through four references to circuit 40.",
    shape:"96 inputs, 1 output, 469 gates through REF",vectors:26,hash:"0xdef4eec1499d82e090352245417113231805f47b86e971980036a790dda21819",block:77753601},
  {id:"42",stage:2,name:"Comparator",role:"Compares two exact 32-bit values for the agreement’s time window.",
    shape:"64 inputs, 1 output, 157 NAND",vectors:26,hash:"0xdd733df6a9388bf1e32cc7a5802abba0170a8a8190fa06d69ff68aca5a2876cc",block:77754478},
  {id:"43",stage:2,name:"Agreement root",role:"Combines the brake, four sum blocks, two comparisons and the duplicate guard into one decision.",
    shape:"197 inputs, 2 outputs, 1 LATCH, 813 gates through REF",vectors:60,hash:"0x6133156f5d78abc1be143281cefb4df2644deae7e35c4d0ef58d94e417f25fd5",block:77754703},
] as const;

export const verifiedAtBlock = {1:77747236,2:77757115} as const;
