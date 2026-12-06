-- Supabase Cron schedules the existing Cloudflare Worker d8 decision indexer (the Workers Free
-- account limit of 5 cron triggers is used by other projects). pg_cron enqueues one authenticated
-- pg_net POST every five minutes; the Worker does the indexing with the existing bounded, atomic,
-- 12-confirmation implementation. Idempotent: safe to apply more than once.
--
-- The bearer token is NOT in this file. It is a dedicated indexing-only secret stored in Supabase
-- Vault under the name 'nweta_indexer_token' (and as the Worker secret INDEXER_RUN_TOKEN). The cron
-- command reads it from vault.decrypted_secrets at run time, so cron.job holds no credential.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- ---- Atomic lease: at most one indexing run at a time, whatever invoked it ----
create table if not exists public.indexer_leases (
  name text primary key,
  holder text not null,
  expires_at timestamptz not null
);
alter table public.indexer_leases enable row level security;
revoke all on public.indexer_leases from public, anon, authenticated;
grant select, insert, update, delete on public.indexer_leases to service_role;

create or replace function public.acquire_indexer_lease(p_name text, p_holder text, p_ttl_seconds integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare got text;
begin
  if p_ttl_seconds < 10 or p_ttl_seconds > 900 then raise exception 'invalid lease ttl'; end if;
  insert into indexer_leases (name, holder, expires_at) values (p_name, p_holder, now() + make_interval(secs => p_ttl_seconds))
  on conflict (name) do update set holder = excluded.holder, expires_at = excluded.expires_at
  where indexer_leases.expires_at < now()
  returning holder into got;
  return got = p_holder;
end $$;
create or replace function public.release_indexer_lease(p_name text, p_holder text)
returns void language sql security definer set search_path = public as $$
  delete from indexer_leases where name = p_name and holder = p_holder;
$$;
revoke all on function public.acquire_indexer_lease(text, text, integer) from public, anon, authenticated;
revoke all on function public.release_indexer_lease(text, text) from public, anon, authenticated;
grant execute on function public.acquire_indexer_lease(text, text, integer) to service_role;
grant execute on function public.release_indexer_lease(text, text) to service_role;

-- ---- Sanitized run status (no secrets, no raw errors) ----
create table if not exists public.indexer_status (
  name text primary key,
  last_attempt_at timestamptz,
  last_success_at timestamptz,
  last_state text,
  last_error text check (last_error is null or length(last_error) <= 200),
  last_source text,
  runs bigint not null default 0,
  failures bigint not null default 0
);
alter table public.indexer_status enable row level security;
revoke all on public.indexer_status from public, anon, authenticated;
grant select, insert, update on public.indexer_status to service_role;

create or replace function public.record_indexer_run(p_name text, p_ok boolean, p_state text, p_error text, p_source text)
returns void language sql security definer set search_path = public as $$
  insert into indexer_status (name, last_attempt_at, last_success_at, last_state, last_error, last_source, runs, failures)
  values (p_name, now(), case when p_ok then now() end, left(p_state, 40), case when p_ok then null else left(p_error, 200) end, left(p_source, 20), 1, case when p_ok then 0 else 1 end)
  on conflict (name) do update set last_attempt_at = now(),
    last_success_at = case when p_ok then now() else indexer_status.last_success_at end,
    last_state = left(p_state, 40), last_error = case when p_ok then null else left(p_error, 200) end, last_source = left(p_source, 20),
    runs = indexer_status.runs + 1, failures = indexer_status.failures + case when p_ok then 0 else 1 end;
$$;
revoke all on function public.record_indexer_run(text, boolean, text, text, text) from public, anon, authenticated;
grant execute on function public.record_indexer_run(text, boolean, text, text, text) to service_role;

-- ---- pg_net hardening ----
-- Queued requests (net.http_request_queue) briefly hold the Authorization header, and
-- net._http_response holds responses. Untrusted API roles get no access to the net schema, its
-- tables or its request functions; Vault's decrypted view stays restricted to privileged roles.
revoke usage on schema net from public, anon, authenticated;
revoke all on all tables in schema net from public, anon, authenticated;
revoke execute on all functions in schema net from public, anon, authenticated;
revoke all on vault.decrypted_secrets from public, anon, authenticated;

-- ---- The schedule (replaced if it already exists) ----
do $$
begin
  if exists (select 1 from cron.job where jobname = 'nweta-decision-indexer') then
    perform cron.unschedule('nweta-decision-indexer');
  end if;
  perform cron.schedule('nweta-decision-indexer', '*/5 * * * *', $job$
    select net.http_post(
      url := 'https://nweta-api.delealufejoel.workers.dev/internal/indexer/run',
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization',
        'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'nweta_indexer_token')),
      body := '{"source":"supabase-cron"}'::jsonb,
      timeout_milliseconds := 55000)
    where exists (select 1 from vault.decrypted_secrets where name = 'nweta_indexer_token');
  $job$);
end $$;
