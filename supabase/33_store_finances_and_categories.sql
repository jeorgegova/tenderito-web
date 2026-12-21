-- ============================================================================
-- Migración 33: Control de Finanzas del Tendero (Ingresos diarios y Gastos)
-- ============================================================================
--   1. public.store_expense_categories: Variables/categorías parametrizables de gastos por tienda
--   2. public.store_cashflow_entries: Registro de ingresos (cuadre de caja en efectivo/transferencia)
--      y gastos por fecha, con RLS para dueños y miembros de la tienda.
-- ============================================================================

-- 1. Categorías / variables parametrizables de gastos
create table if not exists public.store_expense_categories (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  default_amount numeric(12, 2) null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint store_expense_categories_name_chk
    check (char_length(trim(name)) between 1 and 80),
  constraint store_expense_categories_amount_chk
    check (default_amount is null or default_amount >= 0)
);

create index if not exists idx_store_expense_categories_store
  on public.store_expense_categories (store_id, is_active, created_at asc);

-- 2. Movimientos de ingresos (cuadre de caja) y gastos
create table if not exists public.store_cashflow_entries (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  created_by uuid not null default auth.uid(),
  entry_type text not null check (entry_type in ('income', 'expense')),
  category_id uuid null references public.store_expense_categories(id) on delete set null,
  category_name text null,
  cash_amount numeric(12, 2) not null default 0,
  transfer_amount numeric(12, 2) not null default 0,
  amount numeric(12, 2) not null,
  entry_date date not null default ((now() at time zone 'America/Bogota')::date),
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint store_cashflow_entries_cash_chk check (cash_amount >= 0),
  constraint store_cashflow_entries_transfer_chk check (transfer_amount >= 0),
  constraint store_cashflow_entries_amount_chk check (amount > 0)
);

create index if not exists idx_store_cashflow_entries_store_date
  on public.store_cashflow_entries (store_id, entry_date desc, created_at desc);

-- Trigger updated_at compartido
create or replace function public.set_finances_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_store_expense_categories_updated_at on public.store_expense_categories;
create trigger trg_store_expense_categories_updated_at
  before update on public.store_expense_categories
  for each row execute function public.set_finances_updated_at();

drop trigger if exists trg_store_cashflow_entries_updated_at on public.store_cashflow_entries;
create trigger trg_store_cashflow_entries_updated_at
  before update on public.store_cashflow_entries
  for each row execute function public.set_finances_updated_at();

-- Row Level Security (RLS)
alter table public.store_expense_categories enable row level security;
alter table public.store_cashflow_entries enable row level security;

grant select, insert, update, delete on public.store_expense_categories to authenticated;
grant select, insert, update, delete on public.store_cashflow_entries to authenticated;

drop policy if exists store_expense_categories_all on public.store_expense_categories;
create policy store_expense_categories_all on public.store_expense_categories
  for all
  to authenticated
  using (
    exists (
      select 1 from public.stores s
      where s.id = store_expense_categories.store_id
        and (
          s.owner_id = (select auth.uid())
          or exists (
            select 1 from public.store_memberships m
            where m.store_id = s.id and m.user_id = (select auth.uid())
          )
        )
    )
  )
  with check (
    exists (
      select 1 from public.stores s
      where s.id = store_expense_categories.store_id
        and (
          s.owner_id = (select auth.uid())
          or exists (
            select 1 from public.store_memberships m
            where m.store_id = s.id and m.user_id = (select auth.uid())
          )
        )
    )
  );

drop policy if exists store_cashflow_entries_all on public.store_cashflow_entries;
create policy store_cashflow_entries_all on public.store_cashflow_entries
  for all
  to authenticated
  using (
    exists (
      select 1 from public.stores s
      where s.id = store_cashflow_entries.store_id
        and (
          s.owner_id = (select auth.uid())
          or exists (
            select 1 from public.store_memberships m
            where m.store_id = s.id and m.user_id = (select auth.uid())
          )
        )
    )
  )
  with check (
    exists (
      select 1 from public.stores s
      where s.id = store_cashflow_entries.store_id
        and (
          s.owner_id = (select auth.uid())
          or exists (
            select 1 from public.store_memberships m
            where m.store_id = s.id and m.user_id = (select auth.uid())
          )
        )
    )
  );
