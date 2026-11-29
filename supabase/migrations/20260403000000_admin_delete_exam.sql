-- Admins can delete a draft exam from the exam list, but only when nothing
-- depends on it: deleting would otherwise silently cascade enrollments (even
-- paid ones) and lobby messages. Exams with results, enrollments or payments
-- stay as drafts. Questions themselves are never deleted, only unlinked.
create or replace function public.admin_delete_exam(p_exam_id uuid)
returns text
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_exam public.exams;
  v_attempts integer;
  v_enrollments integer;
  v_orders integer;
begin
  if not private.is_admin() then
    raise exception 'Unauthorized';
  end if;

  select * into v_exam from public.exams where id = p_exam_id for update;
  if not found then
    raise exception 'Deneme bulunamadı';
  end if;
  if v_exam.is_active then
    raise exception 'Silinemez: yayındaki bir deneme silinemez, önce yayından kaldırın';
  end if;

  select count(*) into v_attempts from public.exam_attempts where exam_id = p_exam_id;
  select count(*) into v_enrollments from public.exam_enrollments where exam_id = p_exam_id;
  select count(*) into v_orders from public.credit_orders where exam_id = p_exam_id and status = 'paid';
  if v_attempts > 0 or v_enrollments > 0 or v_orders > 0 then
    raise exception 'Silinemez: bu denemeye ait % sınav sonucu, % kayıt ve % ödeme var; taslak olarak kalabilir',
      v_attempts, v_enrollments, v_orders;
  end if;

  delete from public.exams where id = p_exam_id;
  return v_exam.title;
end;
$function$;

revoke all on function public.admin_delete_exam(uuid) from public, anon;
grant execute on function public.admin_delete_exam(uuid) to authenticated;
