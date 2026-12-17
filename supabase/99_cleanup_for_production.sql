-- ============================================================
-- 99_cleanup_for_production.sql
-- Tenderito: Limpieza segura de base de datos para producción.
--
-- QUÉ CONSERVA:
--   - Clientes registrados (public.customers)
--   - Tokens FCM de Firebase (public.dispositivos_vinculados)
--   - Parametrizaciones (public.app_config, public.subscription_plans)
--   - Únicamente la tienda "Tienda Villa Mercedes" (y sus conceptos/membresías)
--
-- QUÉ ELIMINA:
--   - Todos los fiados (public.credits) y abonos (public.payments)
--   - Estados publicitarios (public.store_statuses, public.store_status_views)
--   - Pagos de suscripción de prueba (public.subscription_payments)
--   - Todas las demás tiendas distintas de "Tienda Villa Mercedes"
--   - Reinicia saldos (current_balance = 0) en customers y customer_stores
-- ============================================================

begin;

do $$
declare
  v_keep_store_id uuid;
begin
  -- 1. Verificar que exista "Tienda Villa Mercedes" antes de borrar nada
  select id
  into v_keep_store_id
  from public.stores
  where store_name ilike '%Tienda Villa Mercedes%'
     or store_name ilike '%Villa Mercedes%'
  order by created_at asc
  limit 1;

  if v_keep_store_id is null then
    raise exception 'No se encontró la tienda "Tienda Villa Mercedes". Se aborta la limpieza para evitar pérdida de datos.';
  end if;

  raise notice 'Conservando tienda ID: %', v_keep_store_id;

  -- 2. Borrar todos los abonos y fiados
  delete from public.payments;
  delete from public.credits;

  -- 3. Borrar estados publicitarios y vistas (si existen las tablas)
  if to_regclass('public.store_status_views') is not null then
    execute 'delete from public.store_status_views';
  end if;
  if to_regclass('public.store_statuses') is not null then
    -- Deshabilitar triggers de usuario temporalmente porque trg_eliminar_media_store_status intenta borrar storage.objects directamente
    execute 'alter table public.store_statuses disable trigger user';
    execute 'delete from public.store_statuses';
    execute 'alter table public.store_statuses enable trigger user';
  end if;

  -- 4. Borrar pagos de suscripción de prueba (si existe la tabla)
  if to_regclass('public.subscription_payments') is not null then
    execute 'delete from public.subscription_payments';
  end if;

  -- 5. Eliminar vínculos y datos de otras tiendas distintas a "Tienda Villa Mercedes"
  delete from public.customer_stores
  where store_id <> v_keep_store_id;

  if to_regclass('public.store_custom_concepts') is not null then
    execute 'delete from public.store_custom_concepts where store_id <> $1' using v_keep_store_id;
  end if;

  if to_regclass('public.store_memberships') is not null then
    execute 'delete from public.store_memberships where store_id <> $1' using v_keep_store_id;
  end if;

  delete from public.stores
  where id <> v_keep_store_id;

  -- Eliminar perfiles de prueba distintos al dueño de Tienda Villa Mercedes (y clientes si tuvieran perfil)
  delete from public.profiles
  where id <> (select owner_id from public.stores where id = v_keep_store_id)
    and id not in (select user_id from public.customers where user_id is not null);

  -- 6. Reiniciar saldos a 0 en los vínculos con "Tienda Villa Mercedes"
  update public.customer_stores
  set current_balance = 0,
      free_plan_selected = false
  where store_id = v_keep_store_id;

  raise notice 'Limpieza completada exitosamente.';
end $$;

commit;
