-- ============================================================
-- 32_transfer_payments_and_store_accounts.sql
-- Tenderito:
--   1. Cuentas bancarias/transferencia configurables en cada tienda (stores.payment_accounts)
--   2. Abonos por transferencia desde el cliente con comprobante adjunto,
--      estados: 'pending_confirmation', 'completed', 'rejected', 'cancelled'
--   3. Recálculo de saldos y estados de créditos excluyendo pendientes y rechazados
--   4. RPCs seguras para enviar abono, recordar cada 24h, confirmar/rechazar y consultar pendientes
--   5. Bucket de Storage 'payment-receipts' y RPC obtener_tokens_tienda para push al tendero
-- ============================================================

-- 1. Agregar cuentas de pago a stores
alter table public.stores
  add column if not exists payment_accounts jsonb not null default '[]'::jsonb;

-- 2. Ampliar tabla payments para soportar transferencias, comprobantes y confirmación
alter table public.payments
  add column if not exists payment_method text not null default 'cash',
  add column if not exists transfer_account jsonb null,
  add column if not exists receipt_url text null,
  add column if not exists receipt_path text null,
  add column if not exists rejection_reason text null,
  add column if not exists confirmed_at timestamptz null,
  add column if not exists confirmed_by uuid null,
  add column if not exists reminded_at timestamptz null;

-- Eliminar cualquier constraint previo sobre payments.status y recrearlo con los nuevos estados
do $$
declare
  v_con_name text;
begin
  for v_con_name in
    select conname
    from pg_constraint
    where conrelid = 'public.payments'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%status%'
  loop
    execute format('alter table public.payments drop constraint if exists %I', v_con_name);
  end loop;
end $$;

alter table public.payments
  add constraint payments_status_check
  check (status in ('completed', 'cancelled', 'pending_confirmation', 'rejected'));

create index if not exists payments_store_pending_idx
  on public.payments (store_id, status, created_at desc)
  where payment_method = 'transfer';

-- 3. Actualizar recalc_store_customer_balance para excluir pending_confirmation, rejected y cancelled
create or replace function public.recalc_store_customer_balance(
  p_customer_id uuid, p_store_id uuid
)
returns void language plpgsql security definer set search_path = public
as $$
begin
  update public.customer_stores cs
  set current_balance = greatest(0,
    coalesce((select sum(amount) from public.credits
      where customer_id = p_customer_id
        and store_id = p_store_id
        and coalesce(status, 'pending') not in ('cancelled', 'anulado')), 0)
    - coalesce((select sum(amount) from public.payments
      where customer_id = p_customer_id
        and store_id = p_store_id
        and coalesce(status, 'completed') not in ('cancelled', 'anulado', 'pending_confirmation', 'rejected')), 0)
  )
  where cs.customer_id = p_customer_id and cs.store_id = p_store_id;
end;
$$;

-- 4. Actualizar sync_customer_credit_statuses para ignorar pagos pending_confirmation y rejected
create or replace function public.sync_customer_credit_statuses(
  p_customer_id uuid,
  p_store_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total_credits numeric := 0;
  v_total_payments numeric := 0;
  v_real_balance numeric := null;
  v_effective_paid numeric := 0;
  v_direct_paid numeric := 0;
  v_general_pool numeric := 0;
  v_cred_rec record;
  v_credit_remaining numeric := 0;
  v_applied numeric := 0;
  v_new_status text;
begin
  if p_customer_id is null or p_store_id is null then
    return;
  end if;

  if pg_trigger_depth() > 3 then
    return;
  end if;

  select coalesce(sum(c.amount), 0)
  into v_total_credits
  from public.credits c
  where c.customer_id = p_customer_id
    and c.store_id = p_store_id
    and coalesce(c.status, '') not in ('cancelled', 'anulado');

  select coalesce(sum(p.amount), 0)
  into v_total_payments
  from public.payments p
  where p.customer_id = p_customer_id
    and p.store_id = p_store_id
    and coalesce(p.status, 'completed') not in ('cancelled', 'anulado', 'pending_confirmation', 'rejected');

  select cs.current_balance
  into v_real_balance
  from public.customer_stores cs
  where cs.customer_id = p_customer_id
    and cs.store_id = p_store_id
  limit 1;

  if v_real_balance is not null then
    v_effective_paid := greatest(v_total_payments, greatest(0, v_total_credits - v_real_balance));
  else
    v_effective_paid := v_total_payments;
  end if;

  select coalesce(sum(p.amount), 0)
  into v_direct_paid
  from public.payments p
  where p.customer_id = p_customer_id
    and p.store_id = p_store_id
    and p.credit_id is not null
    and coalesce(p.status, 'completed') not in ('cancelled', 'anulado', 'pending_confirmation', 'rejected');

  v_general_pool := greatest(0, v_effective_paid - v_direct_paid);

  for v_cred_rec in
    select c.id, c.amount, c.status
    from public.credits c
    where c.customer_id = p_customer_id
      and c.store_id = p_store_id
      and coalesce(c.status, '') not in ('cancelled', 'anulado')
    order by c.created_at asc, c.id asc
  loop
    select coalesce(sum(p.amount), 0)
    into v_direct_paid
    from public.payments p
    where p.credit_id = v_cred_rec.id
      and coalesce(p.status, 'completed') not in ('cancelled', 'anulado', 'pending_confirmation', 'rejected');

    v_credit_remaining := greatest(0, v_cred_rec.amount - v_direct_paid);
    v_applied := least(v_credit_remaining, v_general_pool);
    v_general_pool := v_general_pool - v_applied;
    v_credit_remaining := v_credit_remaining - v_applied;

    if v_credit_remaining <= 0.01 then
      v_new_status := 'paid';
    elsif (v_direct_paid + v_applied) > 0.01 then
      v_new_status := 'partially_paid';
    else
      v_new_status := 'pending';
    end if;

    if v_cred_rec.status is distinct from v_new_status then
      update public.credits
      set status = v_new_status
      where id = v_cred_rec.id;
    end if;
  end loop;
end;
$$;

-- 5. RPC: Cliente envía abono por transferencia con comprobante
create or replace function public.submit_customer_transfer_payment(
  p_store_id uuid,
  p_customer_id uuid,
  p_amount numeric,
  p_transfer_account jsonb,
  p_receipt_url text,
  p_receipt_path text default null,
  p_notes text default null
)
returns public.payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_balance numeric := 0;
  v_pending_total numeric := 0;
  v_available_balance numeric := 0;
  v_payment public.payments;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión para realizar un abono.';
  end if;

  if not exists (
    select 1 from public.customers c
    where c.id = p_customer_id and c.user_id = v_uid
  ) then
    raise exception 'No tienes permiso para registrar un abono para este cliente.';
  end if;

  select cs.current_balance
  into v_balance
  from public.customer_stores cs
  where cs.customer_id = p_customer_id
    and cs.store_id = p_store_id
    and cs.active = true
  limit 1;

  if not found then
    raise exception 'No estás vinculado activamente con esta tienda.';
  end if;

  if coalesce(v_balance, 0) <= 0 then
    raise exception 'No tienes deuda pendiente en esta tienda.';
  end if;

  select coalesce(sum(p.amount), 0)
  into v_pending_total
  from public.payments p
  where p.store_id = p_store_id
    and p.customer_id = p_customer_id
    and p.status = 'pending_confirmation';

  v_available_balance := greatest(0, coalesce(v_balance, 0) - v_pending_total);

  if v_available_balance <= 0 then
    raise exception 'Ya tienes abonos pendientes por confirmar que cubren tu deuda actual.';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'El valor del abono debe ser mayor a cero.';
  end if;

  if p_amount > v_available_balance then
    raise exception 'El valor del abono supera tu saldo disponible por abonar (descontando abonos pendientes por confirmar).';
  end if;

  if p_receipt_url is null or length(trim(p_receipt_url)) = 0 then
    raise exception 'Debes adjuntar el comprobante de la transferencia.';
  end if;

  insert into public.payments (
    store_id,
    customer_id,
    created_by,
    amount,
    notes,
    payment_date,
    status,
    payment_method,
    transfer_account,
    receipt_url,
    receipt_path
  ) values (
    p_store_id,
    p_customer_id,
    v_uid,
    p_amount,
    nullif(trim(coalesce(p_notes, '')), ''),
    now(),
    'pending_confirmation',
    'transfer',
    p_transfer_account,
    p_receipt_url,
    p_receipt_path
  )
  returning * into v_payment;

  return v_payment;
end;
$$;

-- 6. RPC: Cliente envía recordatorio de abono pendiente (máximo 1 vez cada 24h)
create or replace function public.remind_pending_transfer_payment(
  p_payment_id uuid
)
returns public.payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_payment public.payments;
  v_last_ref timestamptz;
  v_hours_left integer;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.';
  end if;

  select p.*
  into v_payment
  from public.payments p
  join public.customers c on c.id = p.customer_id
  where p.id = p_payment_id
    and c.user_id = v_uid
  limit 1;

  if not found then
    raise exception 'Abono no encontrado.';
  end if;

  if v_payment.status <> 'pending_confirmation' then
    raise exception 'Este abono ya fue procesado por la tienda.';
  end if;

  v_last_ref := coalesce(v_payment.reminded_at, v_payment.created_at);
  if v_last_ref > now() - interval '24 hours' then
    v_hours_left := greatest(1, ceil(extract(epoch from ((v_last_ref + interval '24 hours') - now())) / 3600.0)::integer);
    raise exception 'Podrás enviar un nuevo recordatorio en % h.', v_hours_left;
  end if;

  update public.payments
  set reminded_at = now()
  where id = p_payment_id
  returning * into v_payment;

  return v_payment;
end;
$$;

-- 7. RPC: Tendero confirma o rechaza un abono pendiente
create or replace function public.review_transfer_payment(
  p_payment_id uuid,
  p_action text,
  p_rejection_reason text default null
)
returns public.payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_payment public.payments;
  v_new_status text;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.';
  end if;

  if p_action not in ('confirm', 'reject') then
    raise exception 'Acción inválida.';
  end if;

  select p.*
  into v_payment
  from public.payments p
  join public.stores s on s.id = p.store_id
  where p.id = p_payment_id
    and (
      s.owner_id = v_uid
      or exists (
        select 1 from public.store_memberships sm
        where sm.store_id = s.id and sm.user_id = v_uid
      )
    )
  limit 1;

  if not found then
    raise exception 'No tienes permiso para validar este abono o no existe.';
  end if;

  if v_payment.status <> 'pending_confirmation' then
    raise exception 'Este abono ya fue procesado anteriormente.';
  end if;

  v_new_status := case when p_action = 'confirm' then 'completed' else 'rejected' end;

  update public.payments
  set
    status = v_new_status,
    rejection_reason = case
      when p_action = 'reject' then nullif(trim(coalesce(p_rejection_reason, '')), '')
      else null
    end,
    confirmed_at = now(),
    confirmed_by = v_uid
  where id = p_payment_id
  returning * into v_payment;

  return v_payment;
end;
$$;

-- 8. RPC: Listar abonos por transferencia de una tienda para la bandeja del tendero (con paginación y filtros)
create or replace function public.get_store_transfer_payments(
  p_store_id uuid,
  p_status text default null,
  p_search text default null,
  p_date date default null,
  p_limit integer default 25,
  p_offset integer default 0
)
returns table (
  id uuid,
  store_id uuid,
  customer_id uuid,
  amount numeric,
  notes text,
  payment_date timestamptz,
  created_at timestamptz,
  status text,
  payment_method text,
  transfer_account jsonb,
  receipt_url text,
  receipt_path text,
  rejection_reason text,
  confirmed_at timestamptz,
  reminded_at timestamptz,
  customer_name text,
  customer_alias text,
  customer_phone text,
  customer_document text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.';
  end if;

  if not exists (
    select 1 from public.stores s
    where s.id = p_store_id
      and (
        s.owner_id = v_uid
        or exists (
          select 1 from public.store_memberships sm
          where sm.store_id = s.id and sm.user_id = v_uid
        )
      )
  ) then
    raise exception 'No tienes permiso para consultar esta tienda.';
  end if;

  return query
  select
    p.id,
    p.store_id,
    p.customer_id,
    p.amount,
    p.notes,
    p.payment_date,
    p.created_at,
    p.status,
    p.payment_method,
    p.transfer_account,
    p.receipt_url,
    p.receipt_path,
    p.rejection_reason,
    p.confirmed_at,
    p.reminded_at,
    c.name as customer_name,
    cs.alias as customer_alias,
    c.phone as customer_phone,
    c.document_number as customer_document
  from public.payments p
  join public.customers c on c.id = p.customer_id
  left join public.customer_stores cs on cs.customer_id = p.customer_id and cs.store_id = p.store_id
  where p.store_id = p_store_id
    and p.payment_method = 'transfer'
    and (p_status is null or p.status = p_status)
    and (
      p_search is null
      or length(trim(p_search)) = 0
      or c.name ilike '%' || trim(p_search) || '%'
      or coalesce(cs.alias, '') ilike '%' || trim(p_search) || '%'
      or coalesce(c.phone, '') ilike '%' || trim(p_search) || '%'
      or coalesce(c.document_number, '') ilike '%' || trim(p_search) || '%'
    )
    and (
      p_date is null
      or (p.created_at at time zone 'America/Bogota')::date = p_date
    )
  order by
    case when p.status = 'pending_confirmation' then 0 else 1 end,
    p.created_at desc
  limit greatest(1, least(coalesce(p_limit, 25), 100))
  offset greatest(0, coalesce(p_offset, 0));
end;
$$;

-- 9. RPC: Obtener tokens FCM del dueño de una tienda (para push-notifications)
create or replace function public.obtener_tokens_tienda(
  p_store_id uuid
)
returns table (
  fcm_token text,
  platform text,
  device_name text
)
language sql
security definer
set search_path = public
as $$
  select dv.fcm_token, dv.platform, dv.device_name
  from public.stores s
  join public.dispositivos_vinculados dv on dv.user_id = s.owner_id
  where s.id = p_store_id
    and dv.is_active = true
    and dv.fcm_token is not null;
$$;

grant execute on function public.submit_customer_transfer_payment(uuid, uuid, numeric, jsonb, text, text, text) to authenticated;
grant execute on function public.remind_pending_transfer_payment(uuid) to authenticated;
grant execute on function public.review_transfer_payment(uuid, text, text) to authenticated;
grant execute on function public.get_store_transfer_payments(uuid, text, text, date, integer, integer) to authenticated;
grant execute on function public.obtener_tokens_tienda(uuid) to authenticated, service_role;

-- 10. Bucket de Storage 'payment-receipts' para comprobantes de transferencia
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment-receipts',
  'payment-receipts',
  true,
  2097152, -- 2 MB máx
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "payment_receipts_public_select" on storage.objects;
create policy "payment_receipts_public_select" on storage.objects
  for select using (bucket_id = 'payment-receipts');

drop policy if exists "payment_receipts_auth_insert" on storage.objects;
create policy "payment_receipts_auth_insert" on storage.objects
  for insert with check (
    bucket_id = 'payment-receipts'
    and auth.role() = 'authenticated'
  );

drop policy if exists "payment_receipts_auth_delete" on storage.objects;
create policy "payment_receipts_auth_delete" on storage.objects
  for delete using (
    bucket_id = 'payment-receipts'
    and auth.role() = 'authenticated'
  );

-- 11. Actualizar validación de anulación de fiados para considerar abonos pendientes por confirmar e ignorar rechazados
create or replace function public.tg_validate_credit_cancellation()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_remaining_credits numeric;
  v_confirmed_payments numeric;
  v_pending_payments numeric;
  v_remaining_balance numeric;
begin
  if (tg_op = 'UPDATE' and new.status = 'cancelled' and coalesce(old.status, '') != 'cancelled') then
    if (new.created_at < now() - interval '24 hours') then
      raise exception 'No es posible anular este fiado porque ya han transcurrido más de 24 horas desde su registro.';
    end if;

    select coalesce(sum(amount), 0) into v_remaining_credits
    from public.credits
    where customer_id = new.customer_id
      and store_id = new.store_id
      and coalesce(status, 'pending') not in ('cancelled', 'anulado')
      and id != new.id;

    select coalesce(sum(amount), 0) into v_confirmed_payments
    from public.payments
    where customer_id = new.customer_id
      and store_id = new.store_id
      and coalesce(status, 'completed') not in ('cancelled', 'anulado', 'pending_confirmation', 'rejected');

    if (v_confirmed_payments > v_remaining_credits) then
      raise exception 'No es posible anular este fiado porque el cliente tiene abonos registrados ($%) que superan los fiados activos restantes ($%). Primero anula los abonos correspondientes para no generar saldo a favor.',
        v_confirmed_payments, v_remaining_credits;
    end if;

    select coalesce(sum(amount), 0) into v_pending_payments
    from public.payments
    where customer_id = new.customer_id
      and store_id = new.store_id
      and status = 'pending_confirmation';

    v_remaining_balance := greatest(0, v_remaining_credits - v_confirmed_payments);
    if (v_pending_payments > 0 and v_remaining_balance < v_pending_payments) then
      raise exception 'No es posible anular este fiado porque el cliente tiene abonos pendientes por confirmar ($%) y su saldo restante ($%) quedaría por debajo de ese monto. Confirma o rechaza primero los abonos pendientes.',
        v_pending_payments, v_remaining_balance;
    end if;
  end if;

  return new;
end;
$$;
