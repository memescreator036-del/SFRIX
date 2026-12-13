-- SFRIX initial production-oriented schema.
-- Apply only to the separate SFRIX Supabase project.
create extension if not exists pgcrypto;

create type public.order_status as enum ('created','awaiting_payment','paid','processing','fulfilled','failed','refunded','cancelled');
create type public.payment_status as enum ('pending','verified','failed','refunded');
create type public.ledger_entry_type as enum ('credit','debit','refund','adjustment');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  phone text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','support')),
  created_at timestamptz not null default now()
);

create table public.networks (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code in ('mtn','airtel','glo','9mobile')),
  name text not null,
  active boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.data_plans (
  id uuid primary key default gen_random_uuid(),
  supplier_plan_ref text,
  network_id uuid not null references public.networks(id),
  name text not null,
  data_mb bigint not null check (data_mb > 0),
  validity text not null,
  selling_price_kobo bigint not null check (selling_price_kobo > 0),
  currency char(3) not null default 'NGN' check (currency = 'NGN'),
  active boolean not null default false,
  supplier_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index data_plans_active_price_idx on public.data_plans(active, selling_price_kobo);

create table public.wallet_accounts (
  user_id uuid primary key references auth.users(id) on delete restrict,
  currency char(3) not null default 'NGN' check (currency = 'NGN'),
  balance_kobo bigint not null default 0 check (balance_kobo >= 0),
  updated_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  plan_id uuid not null references public.data_plans(id),
  recipient_phone text not null,
  amount_kobo bigint not null check (amount_kobo > 0),
  status public.order_status not null default 'created',
  supplier_reference text unique,
  idempotency_key text not null,
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, idempotency_key)
);
create index orders_user_created_idx on public.orders(user_id, created_at desc);

create table public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  order_id uuid references public.orders(id) on delete restrict,
  provider text not null,
  provider_reference text unique,
  amount_kobo bigint not null check (amount_kobo > 0),
  status public.payment_status not null default 'pending',
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.wallet_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  payment_id uuid references public.payment_transactions(id) on delete restrict,
  order_id uuid references public.orders(id) on delete restrict,
  entry_type public.ledger_entry_type not null,
  amount_kobo bigint not null check (amount_kobo > 0),
  description text not null,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);
create index wallet_ledger_user_created_idx on public.wallet_ledger(user_id, created_at desc);

create table public.audit_events (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  entity_type text,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Profile and wallet bootstrap for new auth users.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.profiles(id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name',''));
  insert into public.wallet_accounts(user_id) values (new.id);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Enable RLS on every exposed table.
alter table public.profiles enable row level security;
alter table public.admin_users enable row level security;
alter table public.networks enable row level security;
alter table public.data_plans enable row level security;
alter table public.wallet_accounts enable row level security;
alter table public.orders enable row level security;
alter table public.payment_transactions enable row level security;
alter table public.wallet_ledger enable row level security;
alter table public.audit_events enable row level security;

-- Read-only public catalogue. Supplier prices are not exposed.
create policy "active networks readable" on public.networks
for select to anon, authenticated using (active = true);
create policy "active plans readable" on public.data_plans
for select to anon, authenticated using (active = true);

-- Users can read/update only their own profile.
create policy "read own profile" on public.profiles
for select to authenticated using ((select auth.uid()) = id);
create policy "update own profile" on public.profiles
for update to authenticated using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

-- Own wallet and history are read-only from client.
create policy "read own wallet" on public.wallet_accounts
for select to authenticated using ((select auth.uid()) = user_id);
create policy "read own orders" on public.orders
for select to authenticated using ((select auth.uid()) = user_id);
create policy "read own payments" on public.payment_transactions
for select to authenticated using ((select auth.uid()) = user_id);
create policy "read own ledger" on public.wallet_ledger
for select to authenticated using ((select auth.uid()) = user_id);

-- admin_users and audit_events intentionally have no client policies.
-- They are inaccessible through the client Data API; trusted server-side
-- admin functions can access them using server credentials after role checks.

-- No client INSERT/UPDATE/DELETE policies for money, payments, orders, plans or audit logs.
-- Do not grant service-role credentials to browser/mobile clients.
