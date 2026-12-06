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
