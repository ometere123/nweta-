-- All Nweta migrations, in order. Paste into Supabase Dashboard > SQL Editor and run once.
-- Generated from supabase/migrations/0001-0006; do not edit here.

-- ===== 0001_init.sql =====
begin;
create table public.profiles(subject text primary key,display_name text not null check(char_length(display_name) between 1 and 80),currency text not null check(currency in ('USD','NGN','GBP','EUR','GHS')),language text not null default 'en',large_text boolean not null default false,audio boolean not null default false,updated_at timestamptz not null default now());
create table public.contacts(id uuid primary key default gen_random_uuid(),subject text not null,name text not null check(char_length(name) between 1 and 80),address text not null check(address ~ '^0x[0-9a-f]{40}$'),unique(subject,address));
create table public.transaction_index(chain_id bigint not null,tx_hash text not null,log_index integer not null,account text not null,recipient text not null,amount_units numeric(78,0) not null check(amount_units>0),block_number bigint not null,confirmed_at timestamptz,primary key(chain_id,tx_hash,log_index));
alter table public.profiles enable row level security;
alter table public.contacts enable row level security;
alter table public.transaction_index enable row level security;
revoke all on public.profiles,public.contacts,public.transaction_index from anon,authenticated;
-- Workers service-role only. Every user-specific query must filter the verified JWT subject.
commit;

-- ===== 0002_mvp_lifecycle.sql =====
begin;

alter table public.contacts add column if not exists created_at timestamptz not null default now();

-- User-controlled account registration and single-use ownership challenges.
create table public.accounts(
  subject text primary key,
  owner_address text not null check(owner_address ~ '^0x[0-9a-f]{40}$'),
  account_address text not null unique check(account_address ~ '^0x[0-9a-f]{40}$'),
  chain_id bigint not null check(chain_id > 0),
  registration_tx_hash text,
  status text not null default 'pending' check(status in ('pending','verified','disabled')),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.ownership_challenges(
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  account_address text not null,
  nonce_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  check(expires_at > created_at)
);
create index ownership_challenges_subject_idx on public.ownership_challenges(subject, expires_at);

create table public.payment_quotes(
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  currency text not null check(currency in ('USD','NGN','GBP','EUR','GHS')),
  entered_amount numeric(30,6) not null check(entered_amount > 0),
  amount_units numeric(78,0) not null check(amount_units > 0),
  rate numeric(30,12) not null check(rate > 0),
  source text not null,
  quoted_at timestamptz not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index payment_quotes_subject_idx on public.payment_quotes(subject, created_at desc);

create table public.payment_intents(
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  recipient text not null check(recipient ~ '^0x[0-9a-f]{40}$'),
  currency text not null check(currency in ('USD','NGN','GBP','EUR','GHS')),
  entered_amount numeric(30,6) not null check(entered_amount > 0),
  amount_units numeric(78,0) not null check(amount_units > 0),
  quote_id uuid references public.payment_quotes(id),
  quote_source text not null,
  quote_rate numeric(30,12) not null check(quote_rate > 0),
  quote_at timestamptz not null,
  quote_expires_at timestamptz not null,
  state text not null default 'draft' check(state in ('draft','quoted','reviewed','authorized','awaiting_approval','submitted','confirmed','reverted','blocked','expired','canceled')),
  operation_id text,
  user_operation_hash text,
  idempotency_key text,
  failure_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payment_intents_subject_state_idx on public.payment_intents(subject, state, created_at desc);
create unique index payment_intents_operation_idx on public.payment_intents(operation_id) where operation_id is not null;

create table public.payment_requests(
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  recipient text not null check(recipient ~ '^0x[0-9a-f]{40}$'),
  amount numeric(30,6) not null check(amount > 0),
  currency text not null check(currency in ('USD','NGN','GBP','EUR','GHS')),
  expires_at timestamptz not null,
  status text not null default 'open' check(status in ('open','revoked','paid','expired')),
  share_token_hash text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payment_requests_subject_idx on public.payment_requests(subject, created_at desc);

create table public.receipts(
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  payment_intent_id uuid references public.payment_intents(id),
  tx_hash text,
  status text not null check(status in ('pending','confirmed','reverted')),
  created_at timestamptz not null default now()
);
create index receipts_subject_idx on public.receipts(subject, created_at desc);

create table public.receipt_shares(
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  receipt_id uuid not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.safety_policies(
  subject text primary key,
  account_address text not null,
  daily_limit_units numeric(78,0) not null check(daily_limit_units > 0),
  single_limit_units numeric(78,0) not null check(single_limit_units > 0 and single_limit_units <= daily_limit_units),
  approval_threshold_units numeric(78,0) not null check(approval_threshold_units > 0),
  guardian_address text check(guardian_address is null or guardian_address ~ '^0x[0-9a-f]{40}$'),
  policy_version bigint not null default 0,
  pending_ready_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.safety_approvals(
  id uuid primary key default gen_random_uuid(),
  intent_id uuid not null references public.payment_intents(id),
  owner_subject text not null,
  approver_subject text,
  approver_address text not null check(approver_address ~ '^0x[0-9a-f]{40}$'),
  digest text not null check(digest ~ '^0x[0-9a-f]{64}$'),
  state text not null default 'pending' check(state in ('pending','approved','declined','expired','revoked')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  responded_at timestamptz
);
create index safety_approvals_owner_idx on public.safety_approvals(owner_subject, state, created_at desc);

create table public.guardian_invites(
  id uuid primary key default gen_random_uuid(),
  owner_subject text not null,
  guardian_address text not null check(guardian_address ~ '^0x[0-9a-f]{40}$'),
  scope text not null default 'payment-approval' check(scope in ('payment-approval','recovery')),
  expires_at timestamptz not null,
  status text not null default 'pending' check(status in ('pending','accepted','revoked','expired')),
  token_hash text not null unique,
  created_at timestamptz not null default now()
);

create table public.recovery_requests(
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  account_address text not null,
  new_owner_address text not null check(new_owner_address ~ '^0x[0-9a-f]{40}$'),
  threshold smallint not null check(threshold > 0),
  approvals smallint not null default 0 check(approvals >= 0),
  ready_at timestamptz not null,
  state text not null default 'pending' check(state in ('pending','canceled','executed','expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.transaction_index add column if not exists id uuid default gen_random_uuid();
alter table public.transaction_index add column if not exists subject text not null default '';
alter table public.transaction_index add column if not exists block_hash text not null default '';
alter table public.transaction_index add column if not exists status text not null default 'confirmed' check(status in ('pending','confirmed','reverted','orphaned'));
alter table public.transaction_index add column if not exists created_at timestamptz not null default now();
alter table public.transaction_index add constraint transaction_index_id_unique unique(id);
create index transaction_index_subject_idx on public.transaction_index(subject, block_number desc);

create table public.indexer_checkpoints(
  chain_id bigint primary key,
  next_block bigint not null check(next_block >= 0),
  block_hash text not null,
  finalized_block bigint not null check(finalized_block >= 0),
  updated_at timestamptz not null default now()
);

create table public.notification_preferences(
  subject text primary key,
  in_app boolean not null default true,
  email boolean not null default false,
  push boolean not null default false,
  updated_at timestamptz not null default now()
);
create table public.notification_subscriptions(
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  endpoint_hash text not null,
  endpoint text not null,
  key_p256dh text not null,
  key_auth text not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique(subject, endpoint_hash)
);
create table public.notifications(
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  type text not null,
  title text not null check(char_length(title) between 1 and 160),
  body text not null check(char_length(body) between 1 and 500),
  dedupe_key text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique(subject, dedupe_key)
);
create index notifications_subject_idx on public.notifications(subject, created_at desc);
create table public.notification_deliveries(
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications(id) on delete cascade,
  channel text not null check(channel in ('email','push')),
  state text not null default 'pending' check(state in ('pending','sent','failed','dead_letter')),
  attempts integer not null default 0 check(attempts >= 0),
  next_attempt_at timestamptz,
  last_error text,
  unique(notification_id, channel)
);

create table public.idempotency_keys(
  subject text not null,
  key text not null,
  request_hash text not null,
  response jsonb not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key(subject, key)
);
create index idempotency_expiry_idx on public.idempotency_keys(expires_at);

create table public.audit_log(
  id uuid primary key default gen_random_uuid(),
  subject text,
  action text not null,
  resource_type text not null,
  resource_id text,
  request_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_subject_idx on public.audit_log(subject, created_at desc);

create table public.support_requests(
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  category text not null check(category in ('question','bug','privacy')),
  message text not null check(char_length(message) between 1 and 2000),
  status text not null default 'open' check(status in ('open','in_progress','closed')),
  created_at timestamptz not null default now()
);

-- The Worker uses the Supabase service role after verifying the Privy subject.
-- No client role receives table access; this prevents a client-supplied subject
-- or CORS header from becoming an authorization boundary.
do $$ declare table_name text; begin
  foreach table_name in array array['accounts','ownership_challenges','payment_quotes','payment_intents','payment_requests','receipts','receipt_shares','safety_policies','safety_approvals','guardian_invites','recovery_requests','transaction_index','indexer_checkpoints','notification_preferences','notification_subscriptions','notifications','notification_deliveries','idempotency_keys','audit_log','support_requests'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from anon,authenticated', table_name);
  end loop;
end $$;

commit;


-- ===== 0003_x402_receipts.sql =====
begin;

create table public.x402_purchases (
  challenge text primary key check (challenge ~ '^0x[0-9a-f]{64}$'),
  resource text not null check (length(resource) between 9 and 2048),
  account text not null check (account ~ '^0x[0-9a-f]{40}$'),
  actor text not null check (actor ~ '^0x[0-9a-f]{40}$'),
  recipient text not null check (recipient ~ '^0x[0-9a-f]{40}$'),
  amount bigint not null check (amount between 1 and 4294967295),
  quote_block bigint not null check (quote_block >= 0),
  expires_at timestamptz not null,
  transaction_hash text unique check (transaction_hash ~ '^0x[0-9a-f]{64}$'),
  redeemed_at timestamptz,
  check ((transaction_hash is null) = (redeemed_at is null))
);

alter table public.x402_purchases enable row level security;
revoke all on public.x402_purchases from public, anon, authenticated, service_role;
grant select, insert on public.x402_purchases to service_role;

-- PostgreSQL serializes concurrent updates to a challenge. The unique index
-- additionally arbitrates simultaneous use of one receipt across challenges.
create function public.bind_x402_purchase(p_challenge text, p_transaction text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_transaction is null or p_transaction !~ '^0x[0-9a-f]{64}$' then
    return false;
  end if;
  update public.x402_purchases
     set transaction_hash = p_transaction, redeemed_at = statement_timestamp()
   where challenge = p_challenge
     and transaction_hash is null
     and expires_at > statement_timestamp();
  if found then return true; end if;
  return exists (
    select 1 from public.x402_purchases
    where challenge = p_challenge and transaction_hash = p_transaction
  );
exception when unique_violation then
  return false;
end;
$$;

revoke all on function public.bind_x402_purchase(text,text) from public, anon, authenticated;
grant execute on function public.bind_x402_purchase(text,text) to service_role;

commit;


-- ===== 0004_x402_payment_window.sql =====
begin;
alter table public.x402_purchases add column pay_until timestamptz;
alter table public.x402_purchases add constraint x402_payment_before_claim_expiry
  check (pay_until is null or pay_until <= expires_at);
commit;


-- ===== 0005_agreement_drafts.sql =====
-- Agreement drafts: prepared terms that have not been deployed or funded.
-- Access is only through the API's service role, scoped by the verified Privy subject.
create table public.agreement_drafts(
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  title text not null check(char_length(title) between 1 and 120),
  terms jsonb not null check(jsonb_typeof(terms)='object' and pg_column_size(terms)<=8192),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index agreement_drafts_subject on public.agreement_drafts(subject,updated_at desc);
alter table public.agreement_drafts enable row level security;
-- No policies: anon and authenticated roles cannot read or write; only the service role can.
revoke all on public.agreement_drafts from anon,authenticated;


-- ===== 0006_decision_index.sql =====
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
