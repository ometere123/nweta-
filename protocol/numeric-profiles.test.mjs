import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeExactAmount} from './numeric-profiles.mjs';

test('numeric profiles reject lost precision and overflow',()=>{
  assert.equal(encodeExactAmount('compact','655350000'),65535n);
  assert.throws(()=>encodeExactAmount('compact','10100'),/exact multiple/);
  assert.throws(()=>encodeExactAmount('compact','655360000'),/out of range/);
  assert.equal(encodeExactAmount('everyday','4294967295'),4294967295n);
  assert.throws(()=>encodeExactAmount('everyday','4294967296'),/out of range/);
  assert.equal(encodeExactAmount('high','18446744073709551615'),18446744073709551615n);
  assert.throws(()=>encodeExactAmount('high','18446744073709551616'),/out of range/);
  assert.throws(()=>encodeExactAmount('__proto__',0),/Unknown/);
});
