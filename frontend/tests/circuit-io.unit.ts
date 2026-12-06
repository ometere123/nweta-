import assert from "node:assert/strict";
import test from "node:test";
import { packFields, unpackBits } from "../lib/circuit-io";
import { liveCircuits } from "../lib/live-circuits";
// @ts-expect-error untyped protocol module
import { encodeInputs } from "../../protocol/netlist.mjs";

test("frontend packing equals the protocol encoder for every live circuit", () => {
  for (const circuit of liveCircuits) {
    const values = Object.fromEntries(circuit.fields.map(([n]) => [n, BigInt(circuit.defaults[n] ?? 0)]));
    assert.equal(packFields(circuit.fields, values), encodeInputs(circuit.fields.map(([n, w]) => [n, w]), circuit.defaults), circuit.id);
  }
  const max = 0xffffffffn;
  assert.equal(packFields([["a", 32], ["b", 1]], { a: max, b: 1n }), "0xffffffff01");
  assert.throws(() => packFields([["a", 8]], { a: 256n }), /fit/);
  assert.deepEqual(unpackBits("0x03", 2), [1, 1]);
  assert.deepEqual(unpackBits("0x02", 2), [0, 1]);
});
