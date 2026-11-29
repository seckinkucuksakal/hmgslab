-- Orders carry the exam they pay for, so the page a 3D Secure redirect lands on
-- can name the exam in the payment confirmation.
create or replace function private.credit_order_json(p_order public.credit_orders)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select jsonb_build_object(
    'id', p_order.id,
    'package_id', p_order.package_id,
    'package_name', (select name from public.credit_packages where id = p_order.package_id),
    'exam_id', p_order.exam_id,
    'credits', p_order.credits,
    'amount_kurus', p_order.amount_kurus,
    'currency', p_order.currency,
    'status', p_order.status,
    'created_at', p_order.created_at,
    'paid_at', p_order.paid_at
  )
$function$;
