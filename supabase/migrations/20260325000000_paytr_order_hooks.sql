-- PayTR: the paytr-callback Edge Function calls these after it has verified
-- PayTR's signature. Only the service role (that function) may call them.

-- Payment succeeded: mark the order paid, add the credit and enroll the user
-- (private.fulfill_credit_order). Safe to call twice for the same order.
create or replace function public.paytr_order_paid(p_order_id uuid, p_merchant_oid text, p_total_amount integer)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_order public.credit_orders;
begin
  select * into v_order from public.credit_orders where id = p_order_id for update;
  if not found then
    raise exception 'Sipariş bulunamadı';
  end if;

  -- Installments can add fees, so PayTR's total may be higher, never lower.
  if p_total_amount < v_order.amount_kurus then
    raise exception 'Ödenen tutar sipariş tutarından düşük (% < %)', p_total_amount, v_order.amount_kurus;
  end if;

  -- The money was taken, so an order the user had abandoned is still honoured.
  if v_order.status in ('failed', 'canceled') then
    update public.credit_orders set status = 'pending', canceled_at = null where id = p_order_id;
  end if;

  v_order := private.fulfill_credit_order(p_order_id, 'paytr', p_merchant_oid);
  return private.credit_order_json(v_order);
end;
$function$;

-- Payment failed or was abandoned: a pending order becomes failed.
create or replace function public.paytr_order_failed(p_order_id uuid)
returns void
language sql
security definer
set search_path to ''
as $function$
  update public.credit_orders set status = 'failed' where id = p_order_id and status = 'pending';
$function$;

revoke all on function public.paytr_order_paid(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.paytr_order_failed(uuid) from public, anon, authenticated;
grant execute on function public.paytr_order_paid(uuid, text, integer) to service_role;
grant execute on function public.paytr_order_failed(uuid) to service_role;
