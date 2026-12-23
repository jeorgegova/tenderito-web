-- ============================================================
-- TENDERITO · Fase 37 — Eliminar cuenta de usuario huérfana al borrar tienda
-- ============================================================
-- Permite a Orbit Manager (solo `support_superadmin`) eliminar el usuario
-- de `auth.users` (y su `profile` por cascada) ÚNICAMENTE cuando ya no
-- tiene otras tiendas, membresías, rol de cliente ni registros históricos,
-- dejando el correo libre para volver a registrarse.
-- ============================================================

create or replace function public.orbit_delete_orphan_store_owner(
  p_owner_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_count bigint;
  v_has_customer_user_id boolean;
begin
  if not public.is_support_admin() then
    raise exception 'No autorizado: se requiere rol support_superadmin';
  end if;

  if p_owner_id is null then
    return jsonb_build_object('deleted', false, 'reason', 'ID de usuario vacío');
  end if;

  -- Nunca eliminar cuentas de soporte
  if exists (
    select 1 from public.support_admins sa where sa.user_id = p_owner_id
  ) then
    return jsonb_build_object('deleted', false, 'reason', 'La cuenta pertenece a un administrador de soporte');
  end if;

  -- Verificar si posee otras tiendas
  select count(*) into v_count from public.stores where owner_id = p_owner_id;
  if v_count > 0 then
    return jsonb_build_object('deleted', false, 'reason', format('El usuario aún posee %s tienda(s)', v_count));
  end if;

  -- Verificar membresías en otras tiendas
  select count(*) into v_count from public.store_memberships where user_id = p_owner_id;
  if v_count > 0 then
    return jsonb_build_object('deleted', false, 'reason', format('El usuario aún es miembro de %s tienda(s)', v_count));
  end if;

  -- Verificar si también es cliente final (defensivo por si no existe user_id en customers)
  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'customers'
      and column_name = 'user_id'
  ) into v_has_customer_user_id;

  if v_has_customer_user_id then
    execute 'select count(*) from public.customers where user_id = $1' into v_count using p_owner_id;
    if v_count > 0 then
      return jsonb_build_object('deleted', false, 'reason', 'El usuario también está registrado como cliente final');
    end if;
  end if;

  -- Verificar si creó créditos, abonos o estados históricos
  select count(*) into v_count from public.credits where created_by = p_owner_id;
  if v_count > 0 then
    return jsonb_build_object('deleted', false, 'reason', format('El usuario tiene %s fiado(s) registrados como autor', v_count));
  end if;

  select count(*) into v_count from public.payments where created_by = p_owner_id;
  if v_count > 0 then
    return jsonb_build_object('deleted', false, 'reason', format('El usuario tiene %s abono(s) registrados como autor', v_count));
  end if;

  if exists (
    select 1 from information_schema.tables where table_schema = 'public' and table_name = 'store_statuses'
  ) then
    execute 'select count(*) from public.store_statuses where created_by = $1' into v_count using p_owner_id;
    if v_count > 0 then
      return jsonb_build_object('deleted', false, 'reason', format('El usuario tiene %s estado(s) publicitario(s) creados', v_count));
    end if;
  end if;

  -- Eliminar perfil y usuario Auth (libera el correo para nuevos registros)
  delete from public.profiles where id = p_owner_id;
  delete from auth.users where id = p_owner_id;

  if not found then
    return jsonb_build_object('deleted', false, 'reason', 'El usuario no existía en auth.users');
  end if;

  return jsonb_build_object('deleted', true, 'user_id', p_owner_id);
end;
$$;

revoke all on function public.orbit_delete_orphan_store_owner(uuid) from public;
grant execute on function public.orbit_delete_orphan_store_owner(uuid) to authenticated;
