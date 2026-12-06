import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {mainnetCircuits,verifiedAtBlock} from "../lib/mainnet-evidence";

// The judge page may only show what the mainnet verifiers confirmed.
test("mainnet evidence matches the stage verifier outputs", () => {
  const read = (name: string) => JSON.parse(readFileSync(new URL(`../../docs/${name}`, import.meta.url), "utf8"));
  const verified = {1: read("stage-one-verification.json"), 2: read("stage-two-verification.json")};
  for (const stage of [1, 2] as const) assert.equal(verifiedAtBlock[stage], verified[stage].verifiedAtBlock);
  for (const circuit of mainnetCircuits) {
    const row = verified[circuit.stage].transactions.find((t: {circuitId?: string}) => t.circuitId === circuit.id);
    assert.ok(row, "circuit " + circuit.id + " was not verified");
    assert.equal(circuit.hash, row.hash);
    assert.equal(circuit.block, row.block);
    assert.equal(circuit.vectors, row.vectors ?? row.check.vectors);
  }
  assert.equal(mainnetCircuits.length, 6);
});
