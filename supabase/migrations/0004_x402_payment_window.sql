begin;
alter table public.x402_purchases add column pay_until timestamptz;
alter table public.x402_purchases add constraint x402_payment_before_claim_expiry
  check (pay_until is null or pay_until <= expires_at);
commit;
