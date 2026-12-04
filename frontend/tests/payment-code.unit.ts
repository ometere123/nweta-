import {test} from "node:test";import assert from "node:assert/strict";import {paymentUri,parsePaymentCode} from "../lib/payment-code";
const a="0x1111111111111111111111111111111111111111",t="0x2222222222222222222222222222222222222222";
test("round trip request",()=>assert.deepEqual(parsePaymentCode(paymentUri(a,196,t,5000000n),196,t),{recipient:a,amount:"5"}));
test("reject wrong chain and asset",()=>{assert.throws(()=>parsePaymentCode(paymentUri(a,1,t),196,t));assert.throws(()=>parsePaymentCode(paymentUri(a,196,a,1000000n),196,t));assert.throws(()=>parsePaymentCode("https://example.com",196,t));});
