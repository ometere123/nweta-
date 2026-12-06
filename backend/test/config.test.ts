import { describe, expect, it } from "vitest";
import { D8, microUsdc, readiness, validateConfig } from "../src/config";
// @ts-expect-error untyped protocol module
import { amountUnits } from "../../protocol/sdk.mjs";

const base = { ALLOWED_ORIGIN: "https://nweta.vercel.app", CHAIN_ID: "196", XLAYER_RPC_URL: "https://rpc.xlayer.tech", USDC_ADDRESS: D8.usdc, TAPEOUT_PROCESSOR_ADDRESS: D8.processor, LIVE_ENABLED: "false", X402_ENABLED: "false", INDEXER_CONFIRMATIONS: "12", INDEXER_BATCH_SIZE: "100", X402_PRICE: "0.01", X402_CONFIRMATIONS: "12", X402_RESOURCE_URL: "https://nweta-api.delealufejoel.workers.dev/v1/x402/report" } as any;

describe("configuration preflight", () => {
  it("accepts the reviewed public production values", () => expect(validateConfig(base)).toEqual([]));
  it("converts the decimal x402 price to exact micro-USDC, matching the seller", () => {
    expect(microUsdc("0.01")).toBe(10000n);
    expect(String(amountUnits("0.01"))).toBe("10000");
  });
  it("rejects wrong chain, wrong token, bad flags, wide ranges and malformed values", () => {
    const e = validateConfig({ ...base, CHAIN_ID: "1", USDC_ADDRESS: "0x" + "1".repeat(40), LIVE_ENABLED: "yes", INDEXER_BATCH_SIZE: "2000", X402_PRICE: "0.0000001", X402_ACTOR: "0x" + "0".repeat(40), X402_BUYER_TOKEN: "ABC", X402_RESOURCE_URL: "http://x" });
    for (const m of [/CHAIN_ID/, /USDC_ADDRESS/, /LIVE_ENABLED/, /INDEXER_BATCH_SIZE/, /X402_PRICE/, /X402_ACTOR/, /X402_BUYER_TOKEN/, /X402_RESOURCE_URL/]) expect(e.join("\n")).toMatch(m);
  });
  it("reports disabled features as disabled, not as failures", () => {
    const r = readiness(base).capabilities;
    expect(r.settlement).toBe("disabled"); expect(r.x402).toBe("disabled"); expect(r.legacyVault).toBe("disabled"); expect(r.accountAbstraction).toBe("disabled");
    expect(r.agreementAccount).toBe("configured"); // Stage 3 verified: the official account is recorded
  });
  it("after Stage 3: x402 still needs its fields; settlement follows only the explicit LIVE_ENABLED flag", () => {
    const r = readiness({ ...base, LIVE_ENABLED: "true", X402_ENABLED: "true", DECISION_INDEXER_ENABLED: "true" }).capabilities;
    // With the official account recorded, x402 still needs its account, actor, recipient, token and storage.
    expect(r.x402).toBe("missing"); expect(r.settlement).toBe("configured"); expect(r.decisionIndexer).toBe("missing"); // base has no database
  });
  it("never echoes secret values", () => {
    const secret = "f".repeat(64);
    expect(JSON.stringify(readiness({ ...base, X402_BUYER_TOKEN: secret, SUPABASE_SERVICE_ROLE_KEY: "service-secret", OPENAI_API_KEY: "sk-test" }))).not.toMatch(/fffffff|service-secret|sk-test/);
  });
});
