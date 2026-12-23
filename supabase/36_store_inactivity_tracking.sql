-- ============================================================
-- TENDERITO · Fase 36 — Seguimiento de Inactividad de Tiendas
-- ============================================================
-- 1. Agrega `last_activity_at` y metadatos de aviso/inactivación en `stores`.
-- 2. Backfill inicial usando el último movimiento real (fiados, abonos,
--    clientes vinculados o estados publicitarios).
-- 3. Triggers automáticos para mantener `last_activity_at` al día y reiniciar
--    la cadencia de recordatorios cuando la tienda vuelve a registrar actividad.
-- 4. Funciones RPC listas para notificaciones (3d / 7d / 15d / 30d) y para
--    inactivación segura (soft delete) a los 6 o 12 meses sin deuda pendiente.
-- ============================================================

-- 1. Columnas de inactividad en public.stores
alter table public.stores
  add column if not exists last_activity_at timestamptz not null default now(),
  add column if not exists last_inactivity_notice_at timestamptz,
  add column if not exists inactivity_notice_stage text,
  add column if not exists inactivated_at timestamptz,
  add column if not exists inactivation_reason text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'stores_inactivity_notice_stage_check'
  ) then
    alter table public.stores
      add constraint stores_inactivity_notice_stage_check
      check (
        inactivity_notice_stage is null
        or inactivity_notice_stage in ('3d', '7d', '15d', '30d', '180d', '365d')
      );
  end if;
end $$;

-- Índice parcial para consultar rápidamente tiendas activas más inactivas
create index if not exists idx_stores_last_activity_active
  on public.stores (last_activity_at asc)
  where subscription_status is distinct from 'inactive';

-- 2. Backfill inicial con el último movimiento real de cada tienda
update public.stores s
set last_activity_at = greatest(
  s.created_at,
  coalesce((select max(c.created_at) from public.credits c where c.store_id = s.id), s.created_at),
  coalesce((select max(p.payment_date) from public.payments p where p.store_id = s.id), s.created_at),
  coalesce((select max(cs.joined_at) from public.customer_stores cs where cs.store_id = s.id), s.created_at),
  coalesce((select max(ss.created_at) from public.store_statuses ss where ss.store_id = s.id), s.created_at)
);

-- 3. Trigger para actualizar `last_activity_at` automáticamente
create or replace function public.trg_touch_store_last_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Evita escrituras repetidas si ya hubo actividad en el último minuto
  update public.stores
  set
    last_activity_at = now(),
    last_inactivity_notice_at = null,
    inactivity_notice_stage = null
  where id = new.store_id
    and (
      last_activity_at < now() - interval '1 minute'
      or inactivity_notice_stage is not null
    );

  return new;
end;
$$;

do $$
declare
  tbl text;
  trig_tables text[] := array['credits', 'payments', 'customer_stores', 'store_statuses'];
begin
  foreach tbl in array trig_tables loop
    if exists (
      select 1
      from information_schema.tables
      where table_schema = 'public'
        and table_name = tbl
    ) then
      execute format('drop trigger if exists trg_%I_touch_store_activity on public.%I;', tbl, tbl);
      execute format(
        'create trigger trg_%I_touch_store_activity after insert on public.%I for each row execute function public.trg_touch_store_last_activity();',
        tbl,
        tbl
      );
    end if;
  end loop;
end $$;

-- 4. RPC: Candidatas a notificación progresiva de recordatorio (3d, 7d, 15d, 30d)
create or replace function public.get_stores_for_inactivity_notice()
returns table (
  store_id uuid,
  owner_id uuid,
  store_name text,
  phone text,
  subscription_plan text,
  last_activity_at timestamptz,
  days_inactive integer,
  target_stage text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() <> 'service_role' and not public.is_support_admin() then
    raise exception 'No autorizado';
  end if;

  return query
  with ranked as (
    select
      s.id,
      s.owner_id,
      s.store_name,
      s.phone,
      s.subscription_plan,
      s.last_activity_at,
      s.inactivity_notice_stage,
      floor(extract(epoch from (now() - s.last_activity_at)) / 86400)::integer as d_inactive,
      case
        when s.last_activity_at <= now() - interval '30 days' then '30d'
        when s.last_activity_at <= now() - interval '15 days' then '15d'
        when s.last_activity_at <= now() - interval '7 days' then '7d'
        when s.last_activity_at <= now() - interval '3 days' then '3d'
        else null
      end as next_stage
    from public.stores s
    where coalesce(s.subscription_status, 'active') <> 'inactive'
      and s.last_activity_at <= now() - interval '3 days'
  )
  select
    r.id,
    r.owner_id,
    r.store_name,
    r.phone,
    r.subscription_plan,
    r.last_activity_at,
    r.d_inactive,
    r.next_stage
  from ranked r
  where r.next_stage is not null
    and r.next_stage is distinct from r.inactivity_notice_stage
  order by r.last_activity_at asc;
end;
$$;

revoke all on function public.get_stores_for_inactivity_notice() from public;
grant execute on function public.get_stores_for_inactivity_notice() to authenticated, service_role;

-- 5. RPC: Inactivación segura (soft delete) de tiendas sin actividad (ej. 6 o 12 meses)
--    Protección: omite tiendas que todavía tengan cartera pendiente (current_balance > 0).
create or replace function public.orbit_inactivate_stale_stores(
  p_months integer default 6,
  p_dry_run boolean default true
)
returns table (
  store_id uuid,
  store_name text,
  owner_id uuid,
  last_activity_at timestamptz,
  days_inactive integer,
  pending_balance numeric,
  action_taken text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cutoff timestamptz := now() - make_interval(months => greatest(1, p_months));
  v_reason text := 'inactivity_' || greatest(1, p_months) || 'm';
  r record;
  v_balance numeric;
begin
  if auth.role() <> 'service_role' and not public.is_support_admin() then
    raise exception 'No autorizado: se requiere rol support_superadmin';
  end if;

  for r in
    select
      s.id,
      s.store_name,
      s.owner_id,
      s.last_activity_at
    from public.stores s
    where coalesce(s.subscription_status, 'active') <> 'inactive'
      and s.last_activity_at <= v_cutoff
    order by s.last_activity_at asc
  loop
    select coalesce(sum(cs.current_balance), 0)
      into v_balance
    from public.customer_stores cs
    where cs.store_id = r.id;

    if v_balance > 0 then
      store_id := r.id;
      store_name := r.store_name;
      owner_id := r.owner_id;
      last_activity_at := r.last_activity_at;
      days_inactive := floor(extract(epoch from (now() - r.last_activity_at)) / 86400)::integer;
      pending_balance := v_balance;
      action_taken := 'skipped_pending_balance';
      return next;
    elsif p_dry_run then
      store_id := r.id;
      store_name := r.store_name;
      owner_id := r.owner_id;
      last_activity_at := r.last_activity_at;
      days_inactive := floor(extract(epoch from (now() - r.last_activity_at)) / 86400)::integer;
      pending_balance := v_balance;
      action_taken := 'would_inactivate';
      return next;
    else
      update public.stores
      set
        subscription_status = 'inactive',
        inactivated_at = now(),
        inactivation_reason = v_reason
      where id = r.id;

      if r.owner_id is not null then
        update public.profiles
        set subscription_status = 'inactive'
        where id = r.owner_id;
      end if;

      store_id := r.id;
      store_name := r.store_name;
      owner_id := r.owner_id;
      last_activity_at := r.last_activity_at;
      days_inactive := floor(extract(epoch from (now() - r.last_activity_at)) / 86400)::integer;
      pending_balance := v_balance;
      action_taken := 'inactivated';
      return next;
    end if;
  end loop;
end;
$$;

revoke all on function public.orbit_inactivate_stale_stores(integer, boolean) from public;
grant execute on function public.orbit_inactivate_stale_stores(integer, boolean) to authenticated, service_role;
