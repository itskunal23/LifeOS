-- What each account owns (one-time purchases). Players can read their own rows; only the
-- server's service role can grant or revoke, e.g. from a payment webhook.

create table public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_key text not null check (product_key ~ '^[a-z0-9_]{1,48}$'),
  source text not null check (source in ('purchase', 'dev_grant', 'gift', 'admin')),
  -- e.g. a payment provider's checkout/session id, so a webhook replay can't grant twice
  external_ref text,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (user_id, product_key)
);

create unique index entitlements_external_ref_idx on public.entitlements (external_ref) where external_ref is not null;

alter table public.entitlements enable row level security;

create policy "Players can read their own entitlements"
  on public.entitlements for select
  to authenticated
  using (user_id = (select auth.uid()));

revoke insert, update, delete on public.entitlements from anon, authenticated;
