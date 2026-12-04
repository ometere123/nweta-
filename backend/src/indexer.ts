import { createPublicClient, http, parseAbiItem, type Address } from "viem";
import { createClient } from "@supabase/supabase-js";
import type { Env } from "./env";

export type IndexedTransfer = { txHash: string; logIndex: number; blockNumber: bigint; blockHash: string; from: Address; to: Address; amount: bigint };
export const transferEvent = parseAbiItem("event Transfer(address indexed from,address indexed to,uint256 value)");

export function boundedRanges(from: bigint, to: bigint, size = 2_000n) {
  if (from < 0n || to < from || size <= 0n) throw new Error("Invalid index range");
  const ranges: { from: bigint; to: bigint }[] = [];
  for (let cursor = from; cursor <= to; cursor += size) ranges.push({ from: cursor, to: cursor + size - 1n > to ? to : cursor + size - 1n });
  return ranges;
}

export function dedupeTransfers(events: IndexedTransfer[]) {
  return [...new Map(events.map((event) => [`${event.txHash}:${event.logIndex}`, event])).values()];
}

export async function runIndexer(env: Env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY || !env.XLAYER_RPC_URL || !env.USDC_ADDRESS) return { state: "skipped" as const, reason: "Indexer dependencies are not configured" };
  const chainId = Number(env.CHAIN_ID);
  const client = createPublicClient({ transport: http(env.XLAYER_RPC_URL) });
  if (await client.getChainId() !== chainId) throw new Error("Indexer RPC is on the wrong chain");
  const database = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const head = await client.getBlockNumber();
  const confirmations = BigInt(Math.max(Number(env.INDEXER_CONFIRMATIONS || 12), 1));
  const finalized = head > confirmations ? head - confirmations : 0n;
  const checkpoint = await database.from("indexer_checkpoints").select("next_block,block_hash").eq("chain_id", chainId).maybeSingle();
  if (checkpoint.error) throw new Error("Cannot read indexer checkpoint");
  let cursor = checkpoint.data?.next_block === undefined ? BigInt(env.INDEXER_START_BLOCK || "0") : BigInt(checkpoint.data.next_block);
  if (checkpoint.data?.block_hash && cursor > 0n) {
    const previous = await client.getBlock({ blockNumber: cursor - 1n });
    if (previous.hash !== checkpoint.data.block_hash) {
      const rollbackFrom = cursor > 2_000n ? cursor - 2_000n : 0n;
      const rollback = await database.from("transaction_index").update({ status: "orphaned" }).eq("chain_id", chainId).gte("block_number", String(rollbackFrom));
      if (rollback.error) throw new Error("Cannot mark reorged history");
      cursor = rollbackFrom;
    }
  }
  if (cursor > finalized) return { state: "idle" as const, finalized: String(finalized) };
  const batchSize = BigInt(Math.min(Math.max(Number(env.INDEXER_BATCH_SIZE || 2_000), 1), 2_000));
  const range = boundedRanges(cursor, finalized, batchSize)[0];
  const logs = await client.getLogs({ address: env.USDC_ADDRESS as Address, event: transferEvent, fromBlock: range.from, toBlock: range.to });
  const addresses = [...new Set(logs.flatMap((log) => [log.args.from, log.args.to]).filter((address): address is Address => Boolean(address)))];
  const accounts = addresses.length ? await database.from("accounts").select("subject,account_address").in("account_address", addresses.map((address) => address.toLowerCase())).eq("status", "verified") : { data: [], error: null };
  if (accounts.error) throw new Error("Cannot read indexed accounts");
  const subjects = new Map((accounts.data || []).map((account) => [account.account_address.toLowerCase(), account.subject]));
  const rows = dedupeTransfers(logs.flatMap((log) => {
    const from = log.args.from; const to = log.args.to; const value = log.args.value;
    if (!from || !to || value === undefined) return [];
    const subject = subjects.get(to.toLowerCase()) || subjects.get(from.toLowerCase());
    const account = subjects.has(to.toLowerCase()) ? to : subjects.has(from.toLowerCase()) ? from : undefined;
    if (!subject || !account || !log.transactionHash || log.logIndex === undefined || !log.blockHash) return [];
    return [{ txHash: log.transactionHash, logIndex: Number(log.logIndex), blockNumber: log.blockNumber, blockHash: log.blockHash, from, to, amount: value }];
  }));
  if (rows.length) {
    const result = await database.from("transaction_index").upsert(rows.map((row) => ({ chain_id: chainId, tx_hash: row.txHash, log_index: row.logIndex, subject: subjects.get(row.to.toLowerCase()) || subjects.get(row.from.toLowerCase()), account: subjects.has(row.to.toLowerCase()) ? row.to.toLowerCase() : row.from.toLowerCase(), recipient: row.to.toLowerCase(), amount_units: row.amount.toString(), block_number: String(row.blockNumber), block_hash: row.blockHash, status: "confirmed", confirmed_at: new Date().toISOString() })), { onConflict: "chain_id,tx_hash,log_index" });
    if (result.error) throw new Error("Cannot persist indexed transfers");
  }
  const rangeEndBlock = await client.getBlock({ blockNumber: range.to });
  const saved = await database.from("indexer_checkpoints").upsert({ chain_id: chainId, next_block: String(range.to + 1n), block_hash: rangeEndBlock.hash, finalized_block: String(finalized), updated_at: new Date().toISOString() });
  if (saved.error) throw new Error("Cannot persist indexer checkpoint");
  return { state: "indexed" as const, from: String(range.from), to: String(range.to), rows: rows.length, finalized: String(finalized) };
}
