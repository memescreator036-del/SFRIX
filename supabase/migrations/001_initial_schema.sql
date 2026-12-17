-- SFRIX initial schema
-- Apply only to the dedicated SFRIX Supabase project.
-- Wallet/order mutations must be performed by trusted server-side functions.

create extension if not exists pgcrypto;

create type public.order_status as enum (
  'pending_payment', 'paid', 'processing', 'fulfilled', 'failed', 'refunded', 'cancelled'
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  phone text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('support', 'operations', 'super_admin')),
  created_at timestamptz not null default now()
);

create table public.networks (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  active boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.data_plans (
  id uuid primary key default gen_random_uuid(),
  network_id uuid not null references public.networks(id),
  supplier_plan_code text,
  name text not null,
  data_amount_mb bigint not null check (data_amount_mb > 0),
  validity_days integer not null check (validity_days > 0),
  price_kobo bigint not null check (price_kobo > 0),
  active boolean not null default false,
  created_at timestamptz not null default now(),
  unique(network_id, supplier_plan_code)
);

create table public.wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance_kobo bigint not null default 0 check (balance_kobo >= 0),
  updated_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  plan_id uuid not null references public.data_plans(id),
  recipient_phone text not null,
  amount_kobo bigint not null check (amount_kobo > 0),
  status public.order_status not null default 'pending_payment',
  payment_reference text unique,
  supplier_reference text unique,
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id),
  provider text not null,
  provider_reference text not null unique,
  amount_kobo bigint not null check (amount_kobo > 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  verified_at timestamptz,
  raw_event jsonb,
  created_at timestamptz not null default now()
);

create table public.wallet_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  amount_kobo bigint not null check (amount_kobo <> 0),
  entry_type text not null check (entry_type in ('credit', 'debit', 'refund', 'adjustment')),
  reference text not null unique,
  description text,
  created_at timestamptz not null default now()
);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id),
  event_type text not null,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index orders_user_created_idx on public.orders(user_id, created_at desc);
create index ledger_user_created_idx on public.wallet_ledger(user_id, created_at desc);
create index plans_active_network_idx on public.data_plans(network_id, active);

alter table public.profiles enable row level security;
alter table public.admins enable row level security;
alter table public.networks enable row level security;
alter table public.data_plans enable row level security;
alter table public.wallets enable row level security;
alter table public.orders enable row level security;
alter table public.payment_transactions enable row level security;
alter table public.wallet_ledger enable row level security;
alter table public.audit_events enable row level security;

create policy "profile owner can read" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profile owner can update" on public.profiles
  for update to authenticated using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "active networks public read" on public.networks
  for select to anon, authenticated using (active = true);
create policy "active plans public read" on public.data_plans
  for select to anon, authenticated using (active = true);

create policy "wallet owner read" on public.wallets
  for select to authenticated using (user_id = (select auth.uid()));
create policy "order owner read" on public.orders
  for select to authenticated using (user_id = (select auth.uid()));
create policy "payment owner read" on public.payment_transactions
  for select to authenticated using (
    exists (select 1 from public.orders o
      where o.id = order_id and o.user_id = (select auth.uid()))
  );
create policy "ledger owner read" on public.wallet_ledger
  for select to authenticated using (user_id = (select auth.uid()));

-- No client insert/update/delete policies on wallets, orders, ledger, payments,
-- admins, or audit_events. Trusted server code must use secret credentials safely.
revoke all on public.admins, public.wallets, public.orders,
  public.payment_transactions, public.wallet_ledger, public.audit_events
  from anon, authenticated;
grant select on public.networks, public.data_plans to anon, authenticated;
grant select on public.profiles, public.wallets, public.orders,
  public.payment_transactions, public.wallet_ledger to authenticated;
grant update (display_name, phone) on public.profiles to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles(id) values (new.id);
  insert into public.wallets(user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
