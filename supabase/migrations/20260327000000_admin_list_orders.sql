-- Admin "Ödemeler" screen: latest orders with buyer, exam, status, PayTR
-- reference and consent, so support questions ("I paid but ...") can be
-- answered without touching the database.
create or replace function public.admin_list_credit_orders(p_status text default null, p_limit integer default 200)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not private.is_admin() then
    raise exception 'Unauthorized';
  end if;

  return coalesce((
    select jsonb_agg(row order by created_at desc)
    from (
      select
        o.created_at,
        jsonb_build_object(
          'id', o.id,
          'status', o.status,
          'amount_kurus', o.amount_kurus,
          'currency', o.currency,
          'provider', o.provider,
          'provider_ref', o.provider_ref,
          'created_at', o.created_at,
          'paid_at', o.paid_at,
          'terms_accepted_at', o.terms_accepted_at,
          'terms_version', o.terms_version,
          'user_email', u.email,
          'user_name', p.display_name,
          'exam_title', e.title
        ) as row
      from public.credit_orders o
      left join auth.users u on u.id = o.user_id
      left join public.profiles p on p.id = o.user_id
      left join public.exams e on e.id = o.exam_id
      where p_status is null or o.status = p_status
      order by o.created_at desc
      limit greatest(1, least(coalesce(p_limit, 200), 500))
    ) rows
  ), '[]'::jsonb);
end;
$function$;

revoke all on function public.admin_list_credit_orders(text, integer) from public, anon;
grant execute on function public.admin_list_credit_orders(text, integer) to authenticated;
