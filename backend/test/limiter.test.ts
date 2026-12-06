import { describe, expect, it } from "vitest";
import { RateLimiter, takeToken, type LimiterNamespace } from "../src/limiter";
import { app } from "../src/index";

const take = (limiter: RateLimiter, max = 3) => limiter.fetch(new Request("https://limiter/take", { method: "POST", body: JSON.stringify({ name: "t", max, windowMs: 60_000 }) })).then((r) => r.json() as Promise<{ ok: boolean }>);

describe("strict rate limiter", () => {
  it("refuses requests beyond the window maximum, including concurrent bursts", async () => {
    const limiter = new RateLimiter();
    const results = await Promise.all(Array.from({ length: 10 }, () => take(limiter)));
    expect(results.filter((r) => r.ok)).toHaveLength(3);
  });

  it("routes every request from one client to one object", async () => {
    const objects = new Map<string, RateLimiter>();
    const ns: LimiterNamespace = {
      idFromName: (name) => name,
      get: (id) => { const key = String(id); if (!objects.has(key)) objects.set(key, new RateLimiter()); const o = objects.get(key)!; return { fetch: (_u, init) => o.fetch(new Request("https://limiter/take", init)) }; },
    };
    const run = (client: string) => takeToken(ns, client, "eval", 2, 60_000, () => true);
    expect((await Promise.all([run("a"), run("a"), run("a"), run("b")])).map((r) => r.ok)).toEqual([true, true, false, true]);
  });

  it("returns 429 from the API once the overall limit is exceeded", async () => {
    const env = { ALLOWED_ORIGIN: "https://nweta.vercel.app", CHAIN_ID: "196", LIMITER: undefined };
    const headers = { "CF-Connecting-IP": "203.0.113.9" };
    let last = 0;
    for (let i = 0; i < 125; i++) last = (await app.request("/v1/circuits", { headers }, env)).status;
    expect(last).toBe(429);
  });

  it("reports capabilities independently of settlement", async () => {
    const body = await (await app.request("/health", {}, { ALLOWED_ORIGIN: "x", CHAIN_ID: "196", PRIVY_APP_ID: "a", PRIVY_VERIFICATION_KEY: "k" })).json() as { capabilities: Record<string, boolean> };
    expect(body.capabilities).toMatchObject({ authentication: true, database: false, settlement: false, x402: false });
  });

  it("requires authentication for agreement drafts", async () => {
    const res = await app.request("/v1/agreements/drafts", {}, { ALLOWED_ORIGIN: "x", CHAIN_ID: "196", PRIVY_APP_ID: "a", PRIVY_VERIFICATION_KEY: "k" });
    expect(res.status).toBe(401);
  });
});
