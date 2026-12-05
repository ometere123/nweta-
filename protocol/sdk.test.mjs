import test from 'node:test';
import assert from 'node:assert/strict';
import {Nweta,gasWithHeadroom} from './sdk.mjs';

test('SDK uses the active actor nonce and estimates the reviewed transaction',async()=>{
 const actor='0x00000000000000000000000000000000000000a1';
 const publicClient={
  getChainId:async()=>196,
  getBlock:async()=>({number:100n,timestamp:1000n,gasLimit:30_000_000n}),
  readContract:async(request)=>{
   assert.equal(request.functionName,'nonceFor');
   assert.deepEqual(request.args,[actor]);
   return 7n;
  },
  simulateContract:async(request)=>({result:true,request}),
  estimateContractGas:async(request)=>{
   assert.equal(request.account,actor);
   assert.equal(request.args[0].nonce,7n);
   return 8_000_001n;
  },
 };
 const walletClient={getChainId:async()=>196,writeContract:async(request)=>request};
 const sdk=new Nweta({publicClient,walletClient});
 const prepared=await sdk.prepare({account:actor,recipient:actor,actor,amount:'0.10',task:'0x'+'00'.repeat(32)});
 assert.equal(prepared.intent.nonce,7n);
 await assert.rejects(sdk.submit(prepared,{confirm:async()=>false}),/Not approved/);
 assert.equal((await sdk.submit(prepared,{confirm:async()=>true})).gas,9_600_002n);
 assert.throws(()=>gasWithHeadroom(30_000_001n,30_000_000n),/block limit/);
});
