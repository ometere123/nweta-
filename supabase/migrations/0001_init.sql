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