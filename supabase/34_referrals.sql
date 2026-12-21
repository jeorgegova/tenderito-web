-- ============================================================
-- TENDERITO · Fase 34 — Programa de Referidos (referrers & referral_records)
-- ============================================================

create table if not exists public.referrers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  document_number text not null unique,
  phone text not null,
  bank_account_type text not null default 'Ahorros',
  bank_account_number text not null,
  referral_code text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.referral_records (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.referrers(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  commission_amount numeric(12, 2) not null default 10000 check (commission_amount >= 0),
  status text not null default 'pending' check (status in ('pending', 'paid')),
  paid_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  unique (store_id)
);

create index if not exists idx_referral_records_referrer_status
  on public.referral_records(referrer_id, status, created_at desc);

alter table public.referrers enable row level security;
alter table public.referral_records enable row level security;

drop policy if exists "support_superadmin_all" on public.referrers;
create policy "support_superadmin_all"
  on public.referrers
  for all
  to authenticated
  using (public.is_support_admin())
  with check (public.is_support_admin());

drop policy if exists "support_superadmin_all" on public.referral_records;
create policy "support_superadmin_all"
  on public.referral_records
  for all
  to authenticated
  using (public.is_support_admin())
  with check (public.is_support_admin());
