-- Nweta Proof explorer storage. Public on-chain facts only (no task text, contacts or user data).
-- Written only by the Worker (service role) after provenance verification; read through the Worker API.
create table if not exists public.decision_index (
  chain_id integer not null,
  account text not null check (account ~ '^0x[0-9a-f]{40}$'),
  tx_hash text not null check (tx_hash ~ '^0x[0-9a-f]{64}$'),
  log_index integer not null check (log_index >= 0),
  block_number bigint not null,
  block_hash text not null check (block_hash ~ '^0x[0-9a-f]{64}$'),
  kind text not null check (kind in ('decision','accepted','revoked','approved','approvalRevoked','brakeReset','closed')),
  actor text,
  recipient text,
  amount bigint check (amount is null or amount between 0 and 4294967295),
  paid boolean,
  record jsonb not null check (pg_column_size(record) <= 16384),
  indexed_at timestamptz not null default now(),
  primary key (chain_id, tx_hash, log_index)
);
create index if not exists decision_index_account on public.decision_index (chain_id, account, block_number desc, log_index desc);
create index if not exists decision_index_actor on public.decision_index (chain_id, actor);
create index if not exists decision_index_recipient on public.decision_index (chain_id, recipient);

create table if not exists public.indexer_checkpoints (
  chain_id integer not null,
  account text not null,
  block_number bigint not null,
  block_hash text not null,
  updated_at timestamptz not null default now(),
  primary key (chain_id, account)
);

alter table public.decision_index enable row level security;
alter table public.indexer_checkpoints enable row level security;
revoke all on public.decision_index, public.indexer_checkpoints from anon, authenticated;

-- Atomic commit of one indexed range: idempotent rows plus the checkpoint.
create or replace function public.commit_decision_range(p_chain integer, p_account text, p_rows jsonb, p_block bigint, p_hash text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into decision_index (chain_id, account, tx_hash, log_index, block_number, block_hash, kind, actor, recipient, amount, paid, record)
  select p_chain, p_account, r->>'txHash', (r->>'logIndex')::int, (r->>'blockNumber')::bigint, r->>'blockHash', r->>'kind',
         lower(r->>'actor'), lower(r->>'recipient'), (r->>'amount')::bigint, (r->>'paid')::boolean, r
  from jsonb_array_elements(p_rows) r
  on conflict (chain_id, tx_hash, log_index) do nothing;
  insert into indexer_checkpoints (chain_id, account, block_number, block_hash) values (p_chain, p_account, p_block, p_hash)
  on conflict (chain_id, account) do update set block_number = excluded.block_number, block_hash = excluded.block_hash, updated_at = now();
end $$;
revoke all on function public.commit_decision_range from public, anon, authenticated;

create or replace function public.rollback_decision_range(p_chain integer, p_account text, p_from bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from decision_index where chain_id = p_chain and account = p_account and block_number >= p_from;
  delete from indexer_checkpoints where chain_id = p_chain and account = p_account and block_number >= p_from;
end $$;
revoke all on function public.rollback_decision_range from public, anon, authenticated;
