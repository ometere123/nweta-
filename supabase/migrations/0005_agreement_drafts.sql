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
