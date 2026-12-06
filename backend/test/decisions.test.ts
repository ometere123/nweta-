import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { decode, indexAccount, MemoryStore, replay, verifyProvenance, type ChainClient, type Decision, type RawLog } from "../src/decisions";

// Real logs from the fork rehearsal (protocol/rehearse-demo.mjs). Fork evidence, not mainnet.
const fx = JSON.parse(readFileSync("../docs/fork-demo-logs.json", "utf8"));
const rehearsal = JSON.parse(readFileSync("../docs/fork-demo-rehearsal.json", "utf8"));
const deploy = rehearsal.steps.find((s: any) => s.label === "Deploy NwetaPolicyAccount");
const logs: RawLog[] = fx.steps.flatMap((s: any) => s.logs);
const official = { address: fx.account, deployTx: deploy.hash, deployer: fx.owner };

function chain(hashes = new Map<number, string>(fx.steps.map((s: any) => [s.blockNumber, s.blockHash]))): ChainClient & { hashes: Map<number, string> } {
  const max = Math.max(...fx.steps.map((s: any) => s.blockNumber)) + 20;
  return {
    hashes,
    head: async () => BigInt(max),
    blockHash: async (n) => (hashes.get(Number(n)) ?? `0x${Number(n).toString(16).padStart(64, "0")}`) as any,
    logs: async (_a, from, to) => logs.filter((l) => BigInt(l.blockNumber) >= from && BigInt(l.blockNumber) <= to && hashes.get(Number(l.blockNumber)) === l.blockHash),
    deployment: async (tx) => (tx.toLowerCase() === deploy.hash.toLowerCase() ? { from: fx.owner, contractAddress: fx.account, status: "success" } : null),
  };
}
const start = BigInt(Math.min(...fx.steps.map((s: any) => s.blockNumber)));

describe("Proof indexer on real fork logs", () => {
  it("decodes every paid and refused decision with actor, recipient, amount, proofs and brake state", () => {
    const ds = decode(fx.account, logs).filter((r): r is Decision => r.kind === "decision");
    expect(ds.map((d) => [Number(d.amount), d.paid])).toEqual([[20000, true], [30000, true], [10000, true], [30000, false], [150000, false], [150000, true], [210000, false], [10000, false], [10000, true]]);
    expect(ds.every((d) => d.proofs.length === 4)).toBe(true);
    expect(ds.find((d) => d.amount === "210000")!.brakeAfter).toBe(true);
    expect(ds.find((d) => d.amount === "30000" && !d.paid)!.actor.toLowerCase()).toBe(fx.agent.toLowerCase());
    const kinds = decode(fx.account, logs).map((r) => r.kind);
    for (const k of ["accepted", "approved", "brakeReset", "revoked"]) expect(kinds).toContain(k);
  });

  it("ignores logs from other contracts, even with the same ABI", () => {
    expect(decode("0x0000000000000000000000000000000000000001", logs)).toHaveLength(0);
  });

  it("refuses accounts without verified deployment provenance", async () => {
    const c = chain();
    expect(await verifyProvenance(c, official)).toBe(true);
    await expect(indexAccount(c, new MemoryStore(), { ...official, deployer: "0x0000000000000000000000000000000000000002" }, { startBlock: start })).rejects.toThrow(/provenance/);
  });

  it("paginates in bounded ranges, dedupes on re-run and recovers from its checkpoint", async () => {
    const c = chain(); const store = new MemoryStore();
    const first = await indexAccount(c, store, official, { startBlock: start, range: 3n, confirmations: 2n });
    const n = store.records.size; expect(n).toBeGreaterThan(9);
    expect(store.history.length).toBeGreaterThan(3);
    const again = await indexAccount(c, store, official, { startBlock: start, range: 3n, confirmations: 2n });
    expect(store.records.size).toBe(n); expect(again.committed).toBe(0); expect(first.rolledBack).toBe(false);
    const page = store.page({ account: fx.account }, 0, 5); expect(page.items).toHaveLength(5); expect(page.next).toBe(5);
    expect(store.page({ address: fx.agent }).items.every((r) => r.kind === "decision")).toBe(true);
  });

  it("holds back unconfirmed blocks", async () => {
    const c = chain(); c.head = async () => start + 3n; const store = new MemoryStore();
    await indexAccount(c, store, official, { startBlock: start, confirmations: 12n });
    expect(store.records.size).toBe(0);
  });

  it("rolls back and re-indexes after a reorg", async () => {
    const c = chain(); const store = new MemoryStore();
    await indexAccount(c, store, official, { startBlock: start, range: 2n, confirmations: 0n });
    const before = store.records.size; const cp = (await store.checkpoint(official.address))!;
    c.hashes.set(Number(cp.block), "0x" + "ee".repeat(32)); // the tip block was replaced
    const r = await indexAccount(c, store, official, { startBlock: start, range: 2n, confirmations: 0n, reorgDepth: 4n });
    expect(r.rolledBack).toBe(true); expect(store.records.size).toBeLessThanOrEqual(before);
    expect((await store.checkpoint(official.address))!.hash).toBe("0x" + "ee".repeat(32));
  });

  it("replays a recorded root decision exactly and flags any difference", async () => {
    const d = decode(fx.account, logs).find((r): r is Decision => r.kind === "decision" && r.amount === "210000")!;
    const root = d.proofs.at(-1)!;
    expect((await replay(root, "43", async () => ({ output: root.output, nextState: root.next }))).matches).toBe(true);
    expect((await replay(root, "43", async () => ({ output: "0x03", nextState: "0x00" }))).matches).toBe(false);
  });
});

describe("Production decision indexer wiring", async () => {
  const { runDecisionIndexer, SupabaseDecisionStore } = await import("../src/decision-indexer");
  const env = (over: Record<string, string> = {}) => ({ CHAIN_ID: "196", ALLOWED_ORIGIN: "x", XLAYER_RPC_URL: "http://127.0.0.1:1", DECISION_INDEXER_ENABLED: "true", INDEXER_CONFIRMATIONS: "2", ...over }) as any;
  const client = () => { const c = chain(); return Object.assign(c, { chainId: async () => 196, deploymentBlock: async () => start }); };

  it("skips until an official account is recorded and the indexer is enabled", async () => {
    expect((await runDecisionIndexer(env(), { accounts: [] })).state).toBe("skipped");
    expect((await runDecisionIndexer(env({ DECISION_INDEXER_ENABLED: "false" }), { accounts: [official] })).reason).toMatch(/disabled/);
  });
  it("refuses an RPC on the wrong chain", async () => {
    const c = client(); c.chainId = async () => 1;
    await expect(runDecisionIndexer(env(), { accounts: [official], client: c, store: new MemoryStore() })).rejects.toThrow(/wrong chain/);
  });
  it("bounds work per invocation and resumes from the checkpoint until caught up", async () => {
    const store = new MemoryStore(); const c = client(); let runs = 0; let last: any;
    do { last = await runDecisionIndexer(env({ INDEXER_BATCH_SIZE: "2", INDEXER_MAX_RANGES: "1" }), { accounts: [official], client: c, store }); runs++; }
    while (!last.accounts[0].caughtUp && runs < 200);
    expect(runs).toBeGreaterThan(3);
    expect(store.records.size).toBe(decode(fx.account, logs).length);
  });
  it("never starts before the verified deployment block", async () => {
    const store = new MemoryStore(); const c = client(); const seen: bigint[] = [];
    const logsFn = c.logs; c.logs = async (a, f, t) => { seen.push(f); return logsFn(a, f, t); };
    await runDecisionIndexer(env({ INDEXER_START_BLOCK: "1" }), { accounts: [official], client: c, store });
    expect(seen[0]).toBe(start);
  });
  it("the Supabase store sends atomic, JSON-safe commits to the d8 checkpoint namespace", async () => {
    const calls: any[] = [];
    const db: any = { rpc: async (fn: string, args: any) => { calls.push([fn, args]); return { error: null }; },
      from: (t: string) => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => { calls.push(["from", t]); return { data: null, error: null }; } }) }) }) }) };
    const s = new SupabaseDecisionStore(db, 196);
    expect(await s.checkpoint(official.address as any)).toBeNull();
    const recs = decode(fx.account, logs).slice(0, 2);
    await s.commit(official.address as any, recs, { block: 5n, hash: ("0x" + "AB".repeat(32)) as any });
    await s.rollback(official.address as any, 3n);
    expect(calls[0]).toEqual(["from", "decision_checkpoints"]);
    expect(calls[1][0]).toBe("commit_decision_range");
    expect(calls[1][1].p_block).toBe("5"); expect(calls[1][1].p_hash).toBe("0x" + "ab".repeat(32));
    expect(JSON.stringify(calls[1][1].p_rows)).not.toMatch(/\d+n/);
    expect(calls[2]).toEqual(["rollback_decision_range", { p_chain: 196, p_account: official.address.toLowerCase(), p_from: "3" }]);
  });
});
