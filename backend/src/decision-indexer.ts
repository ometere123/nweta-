// Production wiring for the d8 Proof explorer indexer: X Layer RPC + Supabase storage.
// Indexes only accounts in OFFICIAL_ACCOUNTS whose deployment provenance verifies on-chain.
// Bounded per invocation (ranges of 100 blocks, a fixed number of ranges) so a cron run stays
// inside Workers subrequest and CPU limits; it never scans from genesis.
import { createPublicClient, http, type Address, type Hex } from "viem";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { OFFICIAL_ACCOUNTS, indexAccount, type ChainClient, type Checkpoint, type Official, type RawLog, type Record_, type Store } from "./decisions";
import type { Env } from "./env";

const json = (x: unknown) => JSON.parse(JSON.stringify(x, (_, v) => (typeof v === "bigint" ? v.toString() : v)));

export function rpcChainClient(url: string): ChainClient & { chainId(): Promise<number>; deploymentBlock(tx: Hex): Promise<bigint | null> } {
  const client = createPublicClient({ transport: http(url, { timeout: 20_000 }) });
  return {
    chainId: () => client.getChainId(),
    head: () => client.getBlockNumber(),
    async blockHash(n) { try { return (await client.getBlock({ blockNumber: n })).hash; } catch { return null; } },
    async logs(address, from, to) {
      const logs = await client.getLogs({ address, fromBlock: from, toBlock: to });
      return logs.map((l) => ({ address: l.address, topics: [...l.topics] as string[], data: l.data, logIndex: Number(l.logIndex), transactionHash: l.transactionHash!, blockNumber: l.blockNumber!, blockHash: l.blockHash! })) as RawLog[];
    },
    async deployment(tx) {
      try { const r = await client.getTransactionReceipt({ hash: tx }); return { from: r.from, contractAddress: r.contractAddress ?? null, status: r.status }; } catch { return null; }
    },
    async deploymentBlock(tx) { try { return (await client.getTransactionReceipt({ hash: tx })).blockNumber; } catch { return null; } },
  };
}

/** Supabase store backed by migration 0008 (decision_checkpoints) and the atomic RPC functions. */
export class SupabaseDecisionStore implements Store {
  constructor(private db: SupabaseClient, private chain: number) {}
  async checkpoint(a: Address): Promise<Checkpoint | null> {
    const { data, error } = await this.db.from("decision_checkpoints").select("block_number,block_hash").eq("chain_id", this.chain).eq("account", a.toLowerCase()).maybeSingle();
    if (error) throw Error("Cannot read decision checkpoint");
    return data ? { block: BigInt(data.block_number), hash: data.block_hash as Hex } : null;
  }
  async commit(a: Address, rs: Record_[], cp: Checkpoint) {
    const { error } = await this.db.rpc("commit_decision_range", { p_chain: this.chain, p_account: a.toLowerCase(), p_rows: json(rs), p_block: String(cp.block), p_hash: cp.hash.toLowerCase() });
    if (error) throw Error("Cannot commit decision range");
  }
  async rollback(a: Address, from: bigint) {
    const { error } = await this.db.rpc("rollback_decision_range", { p_chain: this.chain, p_account: a.toLowerCase(), p_from: String(from) });
    if (error) throw Error("Cannot roll back decision range");
  }
}

export type DecisionIndexerResult = { state: "skipped" | "idle" | "indexed"; reason?: string; accounts?: unknown[] };

export async function runDecisionIndexer(env: Env, deps: { accounts?: Official[]; client?: ReturnType<typeof rpcChainClient>; store?: Store } = {}): Promise<DecisionIndexerResult> {
  const accounts = deps.accounts ?? OFFICIAL_ACCOUNTS;
  if (!accounts.length) return { state: "skipped", reason: "No verified official agreement account is recorded yet" };
  if (env.DECISION_INDEXER_ENABLED !== "true") return { state: "skipped", reason: "Decision indexer is disabled (DECISION_INDEXER_ENABLED)" };
  if (!env.XLAYER_RPC_URL) return { state: "skipped", reason: "XLAYER_RPC_URL is not configured" };
  const chain = Number(env.CHAIN_ID || 196);
  const client = deps.client ?? rpcChainClient(env.XLAYER_RPC_URL);
  if ((await client.chainId()) !== chain) throw Error("Decision indexer RPC is on the wrong chain");
  let store = deps.store;
  if (!store) {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return { state: "skipped", reason: "Database is not configured" };
    store = new SupabaseDecisionStore(createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }), chain);
  }
  const confirmations = BigInt(Math.min(Math.max(Number(env.INDEXER_CONFIRMATIONS || 12), 1), 256));
  const range = BigInt(Math.min(Math.max(Number(env.INDEXER_BATCH_SIZE || 100), 1), 100)); // public RPC rejects wider log queries
  const maxRanges = Math.min(Math.max(Number(env.INDEXER_MAX_RANGES || 8), 1), 20);
  const results = [];
  for (const o of accounts) {
    const deployed = await client.deploymentBlock(o.deployTx);
    if (deployed === null) throw Error(`Deployment receipt unavailable for ${o.address}`);
    const configured = env.INDEXER_START_BLOCK ? BigInt(env.INDEXER_START_BLOCK) : 0n;
    const startBlock = configured > deployed ? configured : deployed; // never before the verified deployment block
    results.push({ account: o.address, ...json(await indexAccount(client, store, o, { confirmations, range, startBlock, maxRanges })) });
  }
  return { state: results.some((r) => r.committed > 0) ? "indexed" : "idle", accounts: results };
}
