-- ============================================================
-- TENDERITO · Fase 35 — Validación y registro de códigos de referido
-- ============================================================

-- 1. Validar si un código de referido existe y está activo (solo lectura, sin exponer datos del referidor)
create or replace function public.validate_referral_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
  v_exists boolean;
begin
  v_code := upper(trim(coalesce(p_code, '')));

  if v_code = '' then
    return jsonb_build_object(
      'valid', false,
      'message', 'Ingresa un código de referido'
    );
  end if;

  select exists (
    select 1
    from public.referrers r
    where upper(trim(r.referral_code)) = v_code
      and r.is_active = true
  )
  into v_exists;

  if not v_exists then
    return jsonb_build_object(
      'valid', false,
      'message', 'Código de referido no válido o inactivo'
    );
  end if;

  return jsonb_build_object(
    'valid', true,
    'message', 'Código de referido válido'
  );
end;
$$;

revoke all on function public.validate_referral_code(text) from public;
grant execute on function public.validate_referral_code(text) to anon, authenticated;

-- 2. Registrar el referido asociado a una tienda recién creada
create or replace function public.register_store_referral(
  p_store_id uuid,
  p_referral_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
  v_referrer_id uuid;
  v_commission numeric(12, 2);
begin
  v_code := upper(trim(coalesce(p_referral_code, '')));

  if p_store_id is null or v_code = '' then
    return jsonb_build_object(
      'success', false,
      'message', 'Código de referido o tienda inválida'
    );
  end if;

  if auth.uid() is null then
    return jsonb_build_object(
      'success', false,
      'message', 'Sesión requerida para registrar el referido'
    );
  end if;

  if not exists (
    select 1
    from public.stores s
    where s.id = p_store_id
      and s.owner_id = auth.uid()
  ) then
    return jsonb_build_object(
      'success', false,
      'message', 'No autorizado para registrar referido en esta tienda'
    );
  end if;

  select r.id
  into v_referrer_id
  from public.referrers r
  where upper(trim(r.referral_code)) = v_code
    and r.is_active = true
  limit 1;

  if v_referrer_id is null then
    return jsonb_build_object(
      'success', false,
      'message', 'Código de referido no válido o inactivo'
    );
  end if;

  select coalesce(
    nullif(regexp_replace(coalesce(ac.value, ''), '[^0-9.]', '', 'g'), '')::numeric,
    10000
  )
  into v_commission
  from public.app_config ac
  where ac.key = 'referral_commission_amount'
  limit 1;

  v_commission := coalesce(v_commission, 10000);

  insert into public.referral_records (
    referrer_id,
    store_id,
    commission_amount,
    status
  )
  values (
    v_referrer_id,
    p_store_id,
    v_commission,
    'pending'
  )
  on conflict (store_id) do nothing;

  return jsonb_build_object(
    'success', true,
    'message', 'Código de referido registrado'
  );
end;
$$;

revoke all on function public.register_store_referral(uuid, text) from public;
grant execute on function public.register_store_referral(uuid, text) to authenticated;
