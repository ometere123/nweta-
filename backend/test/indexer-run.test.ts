import { describe, expect, it } from "vitest";
import { indexerTokenValid, runIndexerWithLease } from "../src/indexer-run";
import type { Env } from "../src/env";

const token = "a".repeat(64);
const env = { INDEXER_RUN_TOKEN: token, CHAIN_ID: "196" } as unknown as Env;

// Fake Supabase RPC with a real lease semantics (one holder until released).
function fakeDb() {
  let holder: string | null = null; const calls: { fn: string; args: Record<string, unknown> }[] = [];
  return { calls, rpc: async (fn: string, args: Record<string, unknown>) => {
    calls.push({ fn, args });
    if (fn === "acquire_indexer_lease") { if (holder) return { data: false, error: null }; holder = String(args.p_holder); return { data: true, error: null }; }
    if (fn === "release_indexer_lease") { if (holder === args.p_holder) holder = null; return { data: null, error: null }; }
    return { data: null, error: null };
  } };
}

describe("internal indexer endpoint", () => {
  it("accepts only the dedicated 64-hex token, in constant time", () => {
    expect(indexerTokenValid(env, "Bearer " + token)).toBe(true);
    expect(indexerTokenValid(env, "Bearer " + "b".repeat(64))).toBe(false);
    expect(indexerTokenValid(env, undefined)).toBe(false);
    expect(indexerTokenValid({ ...env, INDEXER_RUN_TOKEN: undefined } as Env, "Bearer ")).toBe(false);
    expect(indexerTokenValid({ ...env, INDEXER_RUN_TOKEN: "short" } as Env, "Bearer short")).toBe(false);
  });
  it("never overlaps: a second run while the lease is held reports busy and does not index", async () => {
    const db = fakeDb(); let runs = 0; let release!: () => void;
    const slow = () => new Promise<{ state: "indexed" }>((ok) => { runs++; release = () => ok({ state: "indexed" }); });
    const first = runIndexerWithLease(env, "test", { db: db as never, run: slow as never });
    await new Promise((r) => setTimeout(r, 0));
    const second = await runIndexerWithLease(env, "test", { db: db as never, run: slow as never });
    expect(second.state).toBe("busy"); expect(runs).toBe(1);
    release(); expect((await first).state).toBe("indexed");
    const third = await runIndexerWithLease(env, "test", { db: db as never, run: async () => ({ state: "idle" as const, accounts: [] }) });
    expect(third.state).toBe("idle");
  });
  it("sanitizes failures and still releases the lease", async () => {
    const db = fakeDb();
    const r = await runIndexerWithLease(env, "test", { db: db as never, run: async () => { throw Error("fetch failed https://secret-rpc.example/key=abc"); } });
    expect(r).toEqual({ state: "failed", reason: "rpc-unavailable" });
    const rec = db.calls.find((c) => c.fn === "record_indexer_run")!;
    expect(JSON.stringify(rec.args)).not.toMatch(/secret-rpc|key=abc/);
    expect(db.calls.at(-1)!.fn).toBe("release_indexer_lease");
  });
  it("records success with the indexer's own result", async () => {
    const db = fakeDb();
    const r = await runIndexerWithLease(env, "supabase-cron", { db: db as never, run: async () => ({ state: "indexed" as const, accounts: [{ account: "0xa", committed: 2, next: "101", finalized: "200", caughtUp: false }] }) });
    expect(r.accounts?.[0]).toMatchObject({ committed: 2, nextBlock: "101", finalizedBlock: "200", caughtUp: false });
    expect(db.calls.find((c) => c.fn === "record_indexer_run")!.args).toMatchObject({ p_ok: true, p_state: "indexed", p_source: "supabase-cron" });
  });
});
