import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {mainnetCircuits,verifiedAtBlock} from "../lib/mainnet-evidence";

// The judge page may only show what the mainnet verifier confirmed.
test("mainnet evidence matches the Stage 1 verifier output", () => {
  const verified = JSON.parse(readFileSync(new URL("../../docs/stage-one-verification.json", import.meta.url), "utf8"));
  assert.equal(verifiedAtBlock, verified.verifiedAtBlock);
  for (const circuit of mainnetCircuits) {
    const row = verified.transactions.find((t: {circuitId?: string}) => t.circuitId === circuit.id);
    assert.ok(row, "circuit " + circuit.id + " was not verified");
    assert.equal(circuit.hash, row.hash);
    assert.equal(circuit.block, row.block);
    assert.equal(circuit.vectors, row.vectors);
  }
});
