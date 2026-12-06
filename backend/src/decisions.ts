// Nweta Proof indexer: decodes NwetaPolicyAccount events into public decision records.
// Storage-agnostic core: finality via confirmations, ≤100-block log ranges, per-range
// checkpoints (recoverable), reorg rollback by block-hash check, and tx:logIndex dedupe.
// Only accounts with verified deployment provenance are indexed; ABI look-alikes are not.
import { decodeEventLog, parseAbi, type Hex, type Address } from "viem";

export const accountAbi = parseAbi([
  "event DecisionProof(bytes32 indexed digest,address indexed circuit,bytes inputs,bytes prior,bytes next,bytes output)",
  "event PaymentDecision(bytes32 indexed digest,address indexed actor,address indexed recipient,uint32 amount,bool paid)",
  "event Accepted(bytes32 indexed terms,address indexed agent)",
  "event Revoked(bytes32 indexed terms)",
  "event Approved(bytes32 indexed digest)",
  "event ApprovalRevoked(bytes32 indexed digest)",
  "event BrakeReset(address indexed actor,uint64 nonce)",
  "event Closed(address indexed owner,uint256 amount)",
]);

export type RawLog = { address: string; topics: string[]; data: string; logIndex: number; transactionHash: string; blockNumber: number | bigint; blockHash: string };
export type Proof = { circuit: Address; inputs: Hex; prior: Hex; next: Hex; output: Hex };
export type Decision = { kind: "decision"; account: Address; txHash: Hex; blockNumber: number; blockHash: Hex; logIndex: number; digest: Hex; actor: Address; recipient: Address; amount: string; paid: boolean; proofs: Proof[]; brakeAfter: boolean | null };
export type AccountEvent = { kind: "accepted" | "revoked" | "approved" | "approvalRevoked" | "brakeReset" | "closed"; account: Address; txHash: Hex; blockNumber: number; blockHash: Hex; logIndex: number; detail: Record<string, string> };
export type Record_ = Decision | AccountEvent;
export const key = (r: { txHash: string; logIndex: number }) => `${r.txHash.toLowerCase()}:${r.logIndex}`;

/** Decode one account's logs. DecisionProofs are attached to the PaymentDecision of the same tx and digest. */
export function decode(account: string, logs: RawLog[]): Record_[] {
  const out: Record_[] = []; const pending = new Map<string, Proof[]>();
  for (const l of [...logs].sort((a, b) => Number(a.blockNumber) - Number(b.blockNumber) || a.logIndex - b.logIndex)) {
    if (l.address.toLowerCase() !== account.toLowerCase()) continue;
    let ev; try { ev = decodeEventLog({ abi: accountAbi, topics: l.topics as [Hex, ...Hex[]], data: l.data as Hex }) } catch { continue }
    const base = { account: account as Address, txHash: l.transactionHash as Hex, blockNumber: Number(l.blockNumber), blockHash: l.blockHash as Hex, logIndex: l.logIndex };
    const a = ev.args as any; const group = `${l.transactionHash}:${a.digest ?? ""}`.toLowerCase();
    switch (ev.eventName) {
      case "DecisionProof": pending.set(group, [...(pending.get(group) ?? []), { circuit: a.circuit, inputs: a.inputs, prior: a.prior, next: a.next, output: a.output }]); break;
      case "PaymentDecision": {
        const proofs = pending.get(group) ?? []; pending.delete(group); const root = proofs.at(-1);
        out.push({ kind: "decision", ...base, digest: a.digest, actor: a.actor, recipient: a.recipient, amount: String(a.amount), paid: a.paid, proofs, brakeAfter: root ? root.next === "0x01" : null }); break;
      }
      case "Accepted": out.push({ kind: "accepted", ...base, detail: { terms: a.terms, agent: a.agent } }); break;
      case "Revoked": out.push({ kind: "revoked", ...base, detail: { terms: a.terms } }); break;
      case "Approved": out.push({ kind: "approved", ...base, detail: { digest: a.digest } }); break;
      case "ApprovalRevoked": out.push({ kind: "approvalRevoked", ...base, detail: { digest: a.digest } }); break;
      case "BrakeReset": out.push({ kind: "brakeReset", ...base, detail: { actor: a.actor, nonce: String(a.nonce) } }); break;
      case "Closed": out.push({ kind: "closed", ...base, detail: { owner: a.owner, amount: String(a.amount) } }); break;
    }
  }
  return out;
}

export type Official = { address: Address; deployTx: Hex; deployer: Address };
/** Official accounts are recorded in the mainnet manifest after a verified Stage 3. Empty until then. */
export const OFFICIAL_ACCOUNTS: Official[] = [
  // Stage 3 (verified 2026-12-06): deployment block 77819788, docs/stage-three-verification.json.
  { address: "0xa10Ee1fDCB412e5e5B65C79644A1FAA248E741e2", deployTx: "0x7b0d8ccdbc73087840905879cc1840219db83473bb75b75529f9d00e4407d724", deployer: "0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710" },
];

export type ChainClient = {
  head(): Promise<bigint>;
  blockHash(n: bigint): Promise<Hex | null>;
  logs(address: Address, from: bigint, to: bigint): Promise<RawLog[]>;
  deployment(tx: Hex): Promise<{ from: Address; contractAddress: Address | null; status: string } | null>;
};
/** Provenance: the recorded deploy transaction succeeded, was sent by the recorded deployer and created this address. */
export async function verifyProvenance(client: ChainClient, o: Official) {
  const r = await client.deployment(o.deployTx);
  return !!r && r.status === "success" && r.from.toLowerCase() === o.deployer.toLowerCase() && r.contractAddress?.toLowerCase() === o.address.toLowerCase();
}

export type Checkpoint = { block: bigint; hash: Hex };
export interface Store {
  checkpoint(account: Address): Promise<Checkpoint | null>;
  /** Must be atomic: records and checkpoint together, idempotent on key(record). */
  commit(account: Address, records: Record_[], cp: Checkpoint): Promise<void>;
  /** Delete records at or after `from` and move the checkpoint before it. */
  rollback(account: Address, from: bigint): Promise<void>;
}

export async function indexAccount(client: ChainClient, store: Store, o: Official, opts: { confirmations?: bigint; range?: bigint; reorgDepth?: bigint; startBlock: bigint; maxRanges?: number }) {
  if (!(await verifyProvenance(client, o))) throw Error(`Refusing to index ${o.address}: provenance not verified`);
  const confirmations = opts.confirmations ?? 12n, range = opts.range ?? 100n, depth = opts.reorgDepth ?? 64n;
  const head = await client.head(); const final = head > confirmations ? head - confirmations : 0n;
  let cp = await store.checkpoint(o.address); let rolledBack = false; let resume = opts.startBlock;
  if (cp && (await client.blockHash(cp.block)) !== cp.hash) {
    const from = cp.block > depth ? cp.block - depth : opts.startBlock;
    await store.rollback(o.address, from); cp = await store.checkpoint(o.address); rolledBack = true; if (from > resume) resume = from;
  }
  let next = cp ? cp.block + 1n : resume; let committed = 0; let ranges = 0; const maxRanges = opts.maxRanges ?? Infinity;
  while (next <= final && ranges < maxRanges) { ranges++;
    const to = next + range - 1n < final ? next + range - 1n : final;
    const records = decode(o.address, await client.logs(o.address, next, to));
    const hash = await client.blockHash(to); if (!hash) throw Error("Block unavailable; retry");
    await store.commit(o.address, records, { block: to, hash }); committed += records.length; next = to + 1n;
  }
  return { finalized: final, committed, rolledBack, next, caughtUp: next > final };
}

/** In-memory store (tests and the local explorer). Production uses migration 0006 with the same contract. */
export class MemoryStore implements Store {
  records = new Map<string, Record_>(); cps = new Map<string, Checkpoint>(); history: Checkpoint[] = [];
  async checkpoint(a: Address) { return this.cps.get(a.toLowerCase()) ?? null }
  async commit(a: Address, rs: Record_[], cp: Checkpoint) { for (const r of rs) this.records.set(key(r), r); this.cps.set(a.toLowerCase(), cp); this.history.push(cp) }
  async rollback(a: Address, from: bigint) {
    for (const [k, r] of this.records) if (r.account.toLowerCase() === a.toLowerCase() && BigInt(r.blockNumber) >= from) this.records.delete(k);
    const prior = this.history.filter(c => c.block < from).at(-1); if (prior) this.cps.set(a.toLowerCase(), prior); else this.cps.delete(a.toLowerCase());
  }
  page(filter: { account?: string; tx?: string; address?: string }, cursor = 0, limit = 20) {
    const rows = [...this.records.values()].filter(r => (!filter.account || r.account.toLowerCase() === filter.account.toLowerCase()) && (!filter.tx || r.txHash.toLowerCase() === filter.tx.toLowerCase()) &&
      (!filter.address || (r.kind === "decision" && [r.actor, r.recipient].some(x => x.toLowerCase() === filter.address!.toLowerCase()))))
      .sort((a, b) => b.blockNumber - a.blockNumber || b.logIndex - a.logIndex);
    return { items: rows.slice(cursor, cursor + limit), next: cursor + limit < rows.length ? cursor + limit : null, total: rows.length };
  }
}

/** Independent replay: re-evaluate a recorded proof on the registered circuit and compare exactly. */
export async function replay(proof: Proof, circuitId: string, evaluate: (id: string, inputs: string, state?: string) => Promise<{ output: string; nextState?: string }>) {
  const r = await evaluate(circuitId, proof.inputs, proof.prior === "0x" ? undefined : proof.prior);
  const sameOutput = r.output.toLowerCase() === proof.output.toLowerCase();
  const sameNext = proof.next === "0x" || (r.nextState ?? "0x").toLowerCase() === proof.next.toLowerCase();
  return { matches: sameOutput && sameNext, recorded: proof, replayed: r };
}
