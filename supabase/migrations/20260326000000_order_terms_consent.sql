-- Distance-selling consent: before a card payment starts, the buyer must accept
-- the Ön Bilgilendirme Formu + Mesafeli Satış Sözleşmesi and agree that the
-- service starts immediately (no right of withdrawal). Kept on the order so it
-- can be proven later. paytr-token refuses to start a payment without it.
alter table public.credit_orders
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists terms_version text;

create or replace function public.accept_order_terms(p_order_id uuid, p_version text)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;
  if coalesce(btrim(p_version), '') = '' or char_length(p_version) > 40 then
    raise exception 'Geçersiz sözleşme sürümü';
  end if;

  update public.credit_orders
  set terms_accepted_at = now(), terms_version = btrim(p_version)
  where id = p_order_id and user_id = auth.uid() and status = 'pending';

  if not found then
    raise exception 'Sipariş bulunamadı';
  end if;
end;
$function$;

revoke all on function public.accept_order_terms(uuid, text) from public, anon;
grant execute on function public.accept_order_terms(uuid, text) to authenticated;
