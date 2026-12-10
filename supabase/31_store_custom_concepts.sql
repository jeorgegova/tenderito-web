-- ============================================================================
-- Migración 31: Lista personalizada de conceptos/productos por tienda
-- ============================================================================
-- Permite a cada tienda guardar, editar y eliminar sus propios ítems
-- personalizados (nombre y valor opcional) en Supabase para usarlos al
-- registrar fiados desde cualquier dispositivo (web o móvil).
-- ============================================================================

create table if not exists public.store_custom_concepts (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  price numeric(12, 2) null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint store_custom_concepts_name_chk
    check (char_length(trim(name)) between 1 and 120),
  constraint store_custom_concepts_price_chk
    check (price is null or price >= 0)
);

comment on table public.store_custom_concepts is
  'Ítems personalizados de concepto/valor guardados por cada tienda para agilizar el registro de fiados.';

create index if not exists idx_store_custom_concepts_store
  on public.store_custom_concepts (store_id, created_at asc);

create or replace function public.set_store_custom_concepts_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_store_custom_concepts_updated_at on public.store_custom_concepts;
create trigger trg_store_custom_concepts_updated_at
  before update on public.store_custom_concepts
  for each row
  execute function public.set_store_custom_concepts_updated_at();

-- Row Level Security (RLS)
alter table public.store_custom_concepts enable row level security;

grant select, insert, update, delete on public.store_custom_concepts to authenticated;

drop policy if exists store_custom_concepts_select on public.store_custom_concepts;
create policy store_custom_concepts_select on public.store_custom_concepts
  for select
  to authenticated
  using (
    exists (
      select 1 from public.stores s
      where s.id = store_custom_concepts.store_id
        and (
          s.owner_id = (select auth.uid())
          or exists (
            select 1 from public.store_memberships m
            where m.store_id = s.id
              and m.user_id = (select auth.uid())
          )
        )
    )
  );

drop policy if exists store_custom_concepts_insert on public.store_custom_concepts;
create policy store_custom_concepts_insert on public.store_custom_concepts
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.stores s
      where s.id = store_custom_concepts.store_id
        and (
          s.owner_id = (select auth.uid())
          or exists (
            select 1 from public.store_memberships m
            where m.store_id = s.id
              and m.user_id = (select auth.uid())
          )
        )
    )
  );

drop policy if exists store_custom_concepts_update on public.store_custom_concepts;
create policy store_custom_concepts_update on public.store_custom_concepts
  for update
  to authenticated
  using (
    exists (
      select 1 from public.stores s
      where s.id = store_custom_concepts.store_id
        and (
          s.owner_id = (select auth.uid())
          or exists (
            select 1 from public.store_memberships m
            where m.store_id = s.id
              and m.user_id = (select auth.uid())
          )
        )
    )
  )
  with check (
    exists (
      select 1 from public.stores s
      where s.id = store_custom_concepts.store_id
        and (
          s.owner_id = (select auth.uid())
          or exists (
            select 1 from public.store_memberships m
            where m.store_id = s.id
              and m.user_id = (select auth.uid())
          )
        )
    )
  );

drop policy if exists store_custom_concepts_delete on public.store_custom_concepts;
create policy store_custom_concepts_delete on public.store_custom_concepts
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.stores s
      where s.id = store_custom_concepts.store_id
        and (
          s.owner_id = (select auth.uid())
          or exists (
            select 1 from public.store_memberships m
            where m.store_id = s.id
              and m.user_id = (select auth.uid())
          )
        )
    )
  );
