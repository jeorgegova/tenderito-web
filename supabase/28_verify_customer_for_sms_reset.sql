-- ==============================================================================
-- 28_verify_customer_for_sms_reset.sql
-- Valida que el documento y celular del cliente existan y coincidan ANTES de
-- enviar un SMS con Firebase Phone Auth (para no consumir cuota en datos errados).
-- ==============================================================================

create or replace function public.verify_customer_for_sms_reset(
  p_document_number text,
  p_phone text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer public.customers;
  v_clean_doc text;
  v_clean_phone text;
  v_cust_phone text;
  v_e164 text;
begin
  v_clean_doc := regexp_replace(upper(trim(coalesce(p_document_number, ''))), '[^0-9A-Z]', '', 'g');
  v_clean_phone := regexp_replace(trim(coalesce(p_phone, '')), '[^0-9]', '', 'g');

  if length(v_clean_doc) = 0 then
    return jsonb_build_object('success', false, 'error', 'Ingresa un número de documento válido.');
  end if;

  if length(v_clean_phone) < 7 then
    return jsonb_build_object('success', false, 'error', 'Ingresa un número de celular válido.');
  end if;

  select * into v_customer
  from public.customers c
  where regexp_replace(upper(c.document_number), '[^0-9A-Z]', '', 'g') = v_clean_doc
  limit 1;

  if v_customer.id is null then
    return jsonb_build_object('success', false, 'error', 'No encontramos una cuenta con ese número de documento.');
  end if;

  if v_customer.user_id is null then
    return jsonb_build_object('success', false, 'error', 'Esta cuenta aún no ha sido activada por primera vez.');
  end if;

  v_cust_phone := regexp_replace(coalesce(v_customer.phone, ''), '[^0-9]', '', 'g');

  if v_cust_phone is null or length(v_cust_phone) = 0 then
    return jsonb_build_object('success', false, 'error', 'Tu cuenta no tiene un celular registrado. Pídele a tu tendero que actualice tu teléfono.');
  end if;

  if v_cust_phone <> v_clean_phone
     and right(v_cust_phone, 7) <> right(v_clean_phone, 7)
     and right(v_cust_phone, 10) <> right(v_clean_phone, 10) then
    return jsonb_build_object('success', false, 'error', 'El número de celular no coincide con el registrado en tu cuenta.');
  end if;

  -- Formatear en E.164 (Colombia +57 por defecto si tiene 10 dígitos)
  if length(v_cust_phone) = 10 and left(v_cust_phone, 1) = '3' then
    v_e164 := '+57' || v_cust_phone;
  elsif left(v_cust_phone, 2) = '57' and length(v_cust_phone) = 12 then
    v_e164 := '+' || v_cust_phone;
  else
    v_e164 := '+' || v_cust_phone;
  end if;

  return jsonb_build_object(
    'success', true,
    'phone_e164', v_e164
  );
end;
$$;

revoke all on function public.verify_customer_for_sms_reset(text, text) from public;
grant execute on function public.verify_customer_for_sms_reset(text, text) to anon, authenticated;
