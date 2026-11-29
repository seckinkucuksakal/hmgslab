-- Admin-only test exams, for trying the product end to end on the live site:
-- * 'payment': a live exam that always starts in about a minute. Admins can
--   buy it again and again (their enrollment is cleared a few minutes after
--   paying), so the checkout, the payment result and the lobby can be tested.
-- * 'direct': a practice exam admins can enter right away, without paying,
--   to try the exam screens.
-- Nobody else ever sees, buys or enters them.
alter table public.exams
  add column test_kind text check (test_kind in ('payment', 'direct'));

-- Can the current user see this exam at all?
create or replace function private.exam_visible(p_exam public.exams)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select p_exam.test_kind is null or private.is_admin()
$function$;
revoke all on function private.exam_visible(public.exams) from public;

-- Only admins can be enrolled in a test exam, however the row gets written
-- (enroll, PayTR callback, ...).
create or replace function private.guard_test_exam_enrollment()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if exists (select 1 from public.exams where id = new.exam_id and test_kind is not null)
     and not exists (select 1 from public.profiles where id = new.user_id and role = 'admin') then
    raise exception 'Deneme bulunamadı veya aktif değil';
  end if;
  return new;
end;
$function$;

create trigger exam_enrollments_test_exam_admins
  before insert or update on public.exam_enrollments
  for each row execute function private.guard_test_exam_enrollment();

-- Keep the payment test exam about a minute away and let admins buy it again.
create or replace function private.roll_payment_test_exams()
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  update public.exams
  set scheduled_start_at = date_trunc('second', now()) + interval '70 seconds'
  where test_kind = 'payment' and exam_mode = 'scheduled';

  delete from public.exam_enrollments en
  using public.exams e
  where e.id = en.exam_id and e.test_kind = 'payment'
    and en.updated_at < now() - interval '5 minutes';

  delete from public.lobby_messages m
  using public.exams e
  where e.id = m.exam_id and e.test_kind = 'payment'
    and m.created_at < now() - interval '1 hour';
end;
$function$;
revoke all on function private.roll_payment_test_exams() from public;

-- Student exam list: test exams only for admins; admins are treated as
-- enrolled in the direct test exam so they can start it right away.
create or replace function public.get_student_exam_list()
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_exam public.exams;
  v_stale uuid;
  v_in_progress uuid;
  v_finalized uuid;
  v_status jsonb;
  v_items jsonb := '[]'::jsonb;
  v_count integer;
  v_enrolled boolean;
  v_entry_closed boolean;
  v_is_admin boolean := private.is_admin();
  v_price integer := (select price_kurus from public.credit_packages where id = 'single');
begin
  if v_user_id is null then
    raise exception 'Unauthorized';
  end if;

  for v_stale in
    select ea.id
    from public.exam_attempts ea
    where ea.user_id = v_user_id and ea.status = 'in_progress'
  loop
    perform private.expire_attempt_if_needed(v_stale);
  end loop;

  perform private.refund_no_show_enrollments(v_user_id);

  for v_exam in
    select e.*
    from public.exams e
    where e.is_active and (e.test_kind is null or v_is_admin)
    order by e.scheduled_start_at asc nulls last, e.updated_at desc, e.id
  loop
    select ea.id into v_in_progress
    from public.exam_attempts ea
    where ea.exam_id = v_exam.id and ea.user_id = v_user_id and ea.status = 'in_progress'
    limit 1;

    select ea.id into v_finalized
    from public.exam_attempts ea
    where ea.exam_id = v_exam.id and ea.user_id = v_user_id
      and ea.status in ('submitted', 'expired')
    order by ea.submitted_at desc nulls last, ea.id desc
    limit 1;

    select count(*)::integer into v_count
    from public.exam_questions where exam_id = v_exam.id;

    v_enrolled := (v_exam.test_kind = 'direct' and v_is_admin) or exists (
      select 1 from public.exam_enrollments en
      where en.user_id = v_user_id and en.exam_id = v_exam.id and en.status = 'active'
    );

    v_entry_closed := v_exam.exam_mode = 'scheduled'
      and now() > coalesce(v_exam.late_entry_until, v_exam.scheduled_end_at);

    if v_exam.exam_mode = 'scheduled' then
      v_status := public.get_exam_live_status(v_exam.id);
    else
      v_status := null;
    end if;

    v_items := v_items || jsonb_build_object(
      'id', v_exam.id,
      'title', v_exam.title,
      'description', v_exam.description,
      'duration_minutes', v_exam.duration_minutes,
      'question_count', v_count,
      'exam_mode', v_exam.exam_mode,
      'scheduled_start_at', v_exam.scheduled_start_at,
      'lobby_open_at', v_exam.lobby_open_at,
      'scheduled_end_at', v_exam.scheduled_end_at,
      'results_publish_at', v_exam.results_publish_at,
      'created_at', v_exam.created_at,
      'price_kurus', v_price,
      'in_progress_attempt_id', v_in_progress,
      'finalized_attempt_id', v_finalized,
      'is_enrolled', v_enrolled,
      'can_enroll', not v_enrolled and not v_entry_closed and v_count > 0,
      'live_state', coalesce(v_status ->> 'exam_state', 'practice'),
      'can_enter_lobby', v_enrolled and coalesce((v_status ->> 'can_enter_lobby')::boolean, false),
      'can_enter_exam', v_enrolled and coalesce((v_status ->> 'can_enter_exam')::boolean, true),
      'results_available', coalesce((v_status ->> 'results_available')::boolean, true),
      'seconds_until_start', coalesce((v_status ->> 'seconds_until_start')::integer, 0),
      'server_now', now(),
      'is_test', v_exam.test_kind is not null
    );
  end loop;

  return v_items;
end;
$function$;

-- Buying: test exams do not exist for non-admins.
create or replace function public.create_exam_order(p_exam_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_pkg public.credit_packages;
  v_exam public.exams;
  v_order public.credit_orders;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  select * into v_exam from public.exams where id = p_exam_id and is_active;
  if not found or not private.exam_visible(v_exam) then
    raise exception 'Deneme bulunamadı veya aktif değil';
  end if;

  if exists (
    select 1 from public.exam_enrollments
    where user_id = v_uid and exam_id = p_exam_id and status = 'active'
  ) then
    raise exception 'Bu denemeye zaten kayıtlısınız';
  end if;

  if v_exam.exam_mode = 'scheduled'
     and now() > coalesce(v_exam.late_entry_until, v_exam.scheduled_end_at) then
    raise exception 'Bu canlı sınavın kayıt süresi sona erdi';
  end if;

  select * into v_pkg from public.credit_packages where id = 'single' and is_active;
  if not found then
    raise exception 'Paket bulunamadı';
  end if;

  perform private.lock_user_credits(v_uid);

  select * into v_order
  from public.credit_orders
  where user_id = v_uid and exam_id = p_exam_id and status = 'pending'
    and amount_kurus = v_pkg.price_kurus
  order by created_at desc
  limit 1;

  if not found then
    insert into public.credit_orders (user_id, package_id, exam_id, credits, amount_kurus, currency)
    values (v_uid, v_pkg.id, p_exam_id, 1, v_pkg.price_kurus, v_pkg.currency)
    returning * into v_order;
  end if;

  return private.credit_order_json(v_order) || jsonb_build_object('exam_id', v_order.exam_id);
end;
$function$;

-- Every 10 seconds on the live database (pg_cron is not available everywhere,
-- e.g. in the local test harness).
do $do$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('roll-payment-test-exams', '10 seconds',
      'select private.roll_payment_test_exams()');
  end if;
end;
$do$;
