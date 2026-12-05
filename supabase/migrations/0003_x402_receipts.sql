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
