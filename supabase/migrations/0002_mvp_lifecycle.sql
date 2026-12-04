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
