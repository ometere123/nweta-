-- Newer Supabase projects no longer grant table privileges to service_role automatically.
-- The Worker is the only data client (anon and authenticated stay revoked), so grant it
-- explicit DML on every public table that 0001-0006 created. x402_purchases keeps the
-- narrower grants defined in 0003 and is skipped here.
begin;
do $$
declare t text;
begin
  for t in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and c.relname <> 'x402_purchases'
  loop
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;
grant usage, select on all sequences in schema public to service_role;
grant execute on function public.commit_decision_range, public.rollback_decision_range, public.bind_x402_purchase to service_role;
commit;
