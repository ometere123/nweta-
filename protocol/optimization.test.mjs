import test from 'node:test';
import assert from 'node:assert/strict';
import {Builder, encodeInputs, evaluate, pack} from './netlist.mjs';

test('optimized arithmetic preserves carry, comparison and ordered outputs', () => {
  const fields = [['a', 4], ['b', 4]];
  const builder = new Builder(fields);
  const {a, b} = builder.inputs;
  const comparison = builder.le(a, b);
  const sum = builder.add(a, b);
  const circuit = builder.finish('arithmetic', [0, comparison, ...sum, comparison, 1]);
  for (let a = 0; a < 16; a++) {
    for (let b = 0; b < 16; b++) {
      const bits = Array.from({length: 5}, (_, index) => ((a + b) >> index) & 1);
      const expected = pack([0, a <= b, ...bits, a <= b, 1]);
      assert.equal(evaluate(circuit, encodeInputs(fields, {a, b})).output, expected);
    }
  }
});
