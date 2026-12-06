-- The d8 Proof explorer needs one checkpoint per (chain, agreement account). Migration 0006 used
-- `create table if not exists public.indexer_checkpoints`, but 0002 had already created that name
-- for the legacy USDC transfer indexer (one row per chain: next_block, finalized_block), so the
-- d8 functions referenced columns that do not exist. This migration is additive: the legacy table
-- and its rows are untouched; the d8 indexer gets its own namespace.
create table if not exists public.decision_checkpoints (
  chain_id integer not null,
  account text not null check (account ~ '^0x[0-9a-f]{40}$'),
  block_number bigint not null check (block_number >= 0),
  block_hash text not null check (block_hash ~ '^0x[0-9a-f]{64}$'),
  updated_at timestamptz not null default now(),
  primary key (chain_id, account)
);
alter table public.decision_checkpoints enable row level security;
revoke all on public.decision_checkpoints from anon, authenticated;
grant select, insert, update, delete on public.decision_checkpoints to service_role;

-- Atomic commit of one indexed range: idempotent rows plus the per-account checkpoint.
create or replace function public.commit_decision_range(p_chain integer, p_account text, p_rows jsonb, p_block bigint, p_hash text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_account !~ '^0x[0-9a-f]{40}$' or p_hash !~ '^0x[0-9a-f]{64}$' then raise exception 'invalid checkpoint'; end if;
  insert into decision_index (chain_id, account, tx_hash, log_index, block_number, block_hash, kind, actor, recipient, amount, paid, record)
  select p_chain, p_account, lower(r->>'txHash'), (r->>'logIndex')::int, (r->>'blockNumber')::bigint, lower(r->>'blockHash'), r->>'kind',
         lower(r->>'actor'), lower(r->>'recipient'), (r->>'amount')::bigint, (r->>'paid')::boolean, r
  from jsonb_array_elements(p_rows) r
  on conflict (chain_id, tx_hash, log_index) do nothing;
  insert into decision_checkpoints (chain_id, account, block_number, block_hash) values (p_chain, p_account, p_block, p_hash)
  on conflict (chain_id, account) do update set block_number = excluded.block_number, block_hash = excluded.block_hash, updated_at = now()
  where decision_checkpoints.block_number < excluded.block_number;
end $$;
revoke all on function public.commit_decision_range from public, anon, authenticated;
grant execute on function public.commit_decision_range to service_role;

-- Reorg rollback: delete rows at or after p_from and move the checkpoint to just before it.
create or replace function public.rollback_decision_range(p_chain integer, p_account text, p_from bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from decision_index where chain_id = p_chain and account = p_account and block_number >= p_from;
  delete from decision_checkpoints where chain_id = p_chain and account = p_account and block_number >= p_from;
end $$;
revoke all on function public.rollback_decision_range from public, anon, authenticated;
grant execute on function public.rollback_decision_range to service_role;
