-- Fix: for normal exams (test_kind null) "test_kind = 'direct'" was null, so
-- is_enrolled and can_enroll came back null and every normal exam showed
-- "Kayıt kapandı". Compare null-safely.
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

    v_enrolled := (v_exam.test_kind is not distinct from 'direct' and v_is_admin) or exists (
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
