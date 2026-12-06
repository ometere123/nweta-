import assert from 'node:assert/strict';
import test from 'node:test';
import {encodeExecute,EXECUTE_SELECTOR} from './intent.mjs';

test('execute(intent) encoding matches viem encodeFunctionData byte for byte',()=>{
  // Vector produced with viem 2.x encodeFunctionData for the account ABI.
  const expected='0x77427b4900000000000000000000000000000000000000000000000000000000000000c100000000000000000000000000000000000000000000000000000000000075300000000000000000000000000000000000000000000000000000000000000007000000000000000000000000000000000000000000000000000000006553f1001111111111111111111111111111111111111111111111111111111111111111';
  assert.equal(encodeExecute({recipient:'0x00000000000000000000000000000000000000c1',amount:'30000',nonce:'7',deadline:'1700000000',task:'0x'+'11'.repeat(32)}),expected);
  assert.equal(EXECUTE_SELECTOR,'0x77427b49');
});
test('encoding refuses amounts outside uint32, zero amounts and malformed tasks',()=>{
  const base={recipient:'0x00000000000000000000000000000000000000c1',amount:'1',nonce:'0',deadline:'1',task:'0x'+'00'.repeat(32)};
  assert.throws(()=>encodeExecute({...base,amount:'4294967296'}),/uint32/);
  assert.throws(()=>encodeExecute({...base,amount:'0'}),/uint32/);
  assert.throws(()=>encodeExecute({...base,task:'0x11'}),/32-byte/);
  assert.throws(()=>encodeExecute({...base,recipient:'nope'}),/address/);
});
