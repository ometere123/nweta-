# ADR-002: durable event indexing

Status: schema and API contract implemented; Worker queue/indexer activation remains external configuration work.

Supabase PostgreSQL stores indexed transfer records and checkpoints. The unique `(chain_id, tx_hash, log_index)` key deduplicates repeated provider responses. A checkpoint stores the next block, block hash and finalized block so a bounded worker can verify continuity, retry failed ranges and roll back derived rows after a reorg. Client RPC reads remain a recent-history fallback only and never become settlement truth.

Indexing must be idempotent, bounded by block range, confirmation-aware and atomic with its checkpoint update. A queue consumer must use retry/backoff and a dead-letter state. No client route is allowed to mark a payment confirmed; confirmation comes from indexed chain evidence.
