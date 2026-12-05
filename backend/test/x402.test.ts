import {describe,expect,it} from "vitest";
import {verifyMessage} from "viem";
import {generatePrivateKey,privateKeyToAccount} from "viem/accounts";
import {attributionMessage} from "../../protocol/x402.mjs";

describe("x402 wallet attribution",()=>{
  it("authenticates the scoped actor and rejects changes to the receipt or quote",async ()=>{
    const actor=privateKeyToAccount(generatePrivateKey());
    const other=privateKeyToAccount(generatePrivateKey());
    const quote={account:other.address,url:"https://seller.example/v1/x402/report",recipient:actor.address,
      amount:"200000",challenge:"0x"+"ab".repeat(32),transaction:"0x"+"cd".repeat(32)};
    const message=attributionMessage(quote);
    const signature=await actor.signMessage({message});
    expect(await verifyMessage({address:actor.address,message,signature})).toBe(true);
    expect(await verifyMessage({address:other.address,message,signature})).toBe(false);
    for(const change of [{challenge:"0x"+"ef".repeat(32)},{transaction:"0x"+"ee".repeat(32)},
      {url:"https://other.example/v1/x402/report"},{amount:"200001"},{account:actor.address},{recipient:other.address}]){
      expect(await verifyMessage({address:actor.address,message:attributionMessage({...quote,...change}),signature})).toBe(false);
    }
  });
});
