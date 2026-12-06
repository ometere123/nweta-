import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { checkBits, circuits } from "../src/circuits";
import { app } from "../src/index";

const env = { ALLOWED_ORIGIN: "https://nweta.example", CHAIN_ID: "196", LIVE_ENABLED: "false" } as any;
const manifest = JSON.parse(readFileSync(new URL("../../docs/xlayer-mainnet.json", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"), "utf8") as string);

describe("registered circuits", () => {
  it("match the verified mainnet manifest exactly", () => {
    const byId = Object.fromEntries(Object.values(manifest.tapeOut.circuits as Record<string, any>).map((c) => [c.id, c]));
    expect(circuits.map((c) => c.id)).toEqual(["38", "39", "40", "41", "42", "43"]);
    for (const c of circuits) {
      expect(c.netlistKeccak256).toBe(byId[c.id].netlistKeccak256);
      expect([c.nIn, c.nOut, c.nState, c.gateCount]).toEqual(byId[c.id].dimensions);
      expect(c.fields.reduce((n, [, w]) => n + w, 0)).toBe(c.nIn);
    }
    expect(circuits.find((c) => c.id === "43")!.children).toEqual(["39", "40", "40", "40", "40", "42", "42", "38"]);
  });
  it("rejects wrong lengths and bits beyond the width", () => {
    expect(checkBits("0x03", 2, "inputs")).toBe("0x03");
    expect(() => checkBits("0x04", 2, "inputs")).toThrow(/beyond/);
    expect(() => checkBits("0x0000", 2, "inputs")).toThrow(/1 bytes/);
    expect(() => checkBits("03", 2, "inputs")).toThrow();
  });
  it("lists circuits publicly and validates evaluation requests before any RPC", async () => {
    const list = await app.request("/v1/circuits", {}, env);
    expect(list.status).toBe(200);
    expect(((await list.json()) as { settlement: string }).settlement).toBe("not deployed");
    const unknown = await app.request("/v1/circuits/37/evaluate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ inputs: "0x00" }) }, env);
    expect(unknown.status).toBe(400);
    const extra = await app.request("/v1/circuits/38/evaluate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ inputs: "0x00", sign: true }) }, env);
    expect(extra.status).toBe(400);
  });
  it("refuses other origins", async () => {
    const r = await app.request("/health", { headers: { Origin: "https://evil.example" } }, env);
    expect(r.headers.get("Access-Control-Allow-Origin")).toBeFalsy();
    const ok = await app.request("/health", { headers: { Origin: "https://nweta.example" } }, env);
    expect(ok.headers.get("Access-Control-Allow-Origin")).toBe("https://nweta.example");
  });
});
