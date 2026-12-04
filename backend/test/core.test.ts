import { describe, it, expect } from "vitest";
import { settlement } from "../src/money";
import { pack, expected, netlist } from "../src/tapeout";
import { DeterministicBundlerAdapter, validateUserOperation } from "../src/providers";
import { boundedRanges, dedupeTransfers } from "../src/indexer";
import { app } from "../src/index";

const localEnv = { ALLOWED_ORIGIN: "http://localhost:3000", CHAIN_ID: "196", LIVE_ENABLED: "false" } as any;

describe("money", () => {
  it("converts and rounds down to six decimals", () => expect(settlement("5000", 1800)).toBe("2777777"));
  it("rejects zero, malformed and overflow amounts", () => {
    expect(() => settlement("0", 1)).toThrow();
    expect(() => settlement("1.1234567", 1)).toThrow();
    expect(() => settlement("9999999999999999", 1)).toThrow();
  });
});

describe("circuit", () => {
  it("matches every truth-table row", () => {
    const gates = netlist.slice(2).match(/.{14}/g)!;
    for (let n = 0; n < 16; n++) {
      const bits = Array.from({ length: 4 }, (_, i) => !!(n & (1 << i)));
      const signals = [false, true, ...bits];
      for (const gate of gates) {
        const a = parseInt(gate.slice(2, 8), 16);
        const b = parseInt(gate.slice(8), 16);
        expect(a).toBeLessThan(signals.length);
        expect(b).toBeLessThan(signals.length);
        signals.push(!(signals[a] && signals[b]));
      }
      expect(signals.at(-1)).toBe(expected(bits));
      expect(parseInt(pack(bits), 16)).toBe(n);
    }
  });
});

describe("API boundaries", () => {
  it("rejects protected calls without a verified session", async () => {
    const response = await app.request("/v1/quotes", { method: "POST", body: "{}" }, localEnv);
    expect(response.status).toBe(401);
  });

  it("returns explicit deterministic rates when live FX is not configured", async () => {
    const response = await app.request("/v1/rates", undefined, localEnv);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ live: false, source: "deterministic-test-adapter", indicative: true });
  });
});

describe("account-abstraction adapter", () => {
  const valid = { sender: "0x1111111111111111111111111111111111111111", nonce: "0", callData: "0x1234", signature: "0x01", chainId: 196 };
  it("validates chain and operation fields", () => {
    expect(() => validateUserOperation(valid, 196)).not.toThrow();
    expect(() => validateUserOperation({ ...valid, chainId: 1 }, 196)).toThrow("Wrong user operation chain");
  });
  it("provides deterministic simulation and submission for tests", async () => {
    const adapter = new DeterministicBundlerAdapter();
    await expect(adapter.simulate(valid)).resolves.toEqual({ ok: true });
    await expect(adapter.submit(valid)).resolves.toMatchObject({ status: "submitted" });
    await expect(adapter.simulate({ ...valid, signature: "0xdead" })).resolves.toEqual({ ok: false, reason: "Invalid signature" });
  });
});

describe("indexer primitives", () => {
  it("splits bounded ranges and deduplicates provider retries", () => {
    expect(boundedRanges(0n, 4_001n, 2_000n)).toEqual([{ from: 0n, to: 1_999n }, { from: 2_000n, to: 3_999n }, { from: 4_000n, to: 4_001n }]);
    const event = { txHash: "0x1", logIndex: 0, blockNumber: 1n, blockHash: "0x2", from: "0x1111111111111111111111111111111111111111", to: "0x2222222222222222222222222222222222222222", amount: 1n } as const;
    expect(dedupeTransfers([event, event])).toHaveLength(1);
  });
});
