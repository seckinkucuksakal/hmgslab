-- Results (and with them the answer key) must never be visible while someone
-- can still be answering. Previously an admin could publish early, either with
-- "Sonuçları şimdi yayınla" or a custom publish time before the exam ended.

-- 1. Custom publish times may no longer precede the scheduled end.
create or replace function private.apply_scheduled_exam_times()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  if new.exam_mode = 'practice' then
    new.scheduled_start_at := null;
    new.lobby_open_at := null;
    new.late_entry_until := null;
    new.scheduled_end_at := null;
    new.results_publish_at := null;
    new.results_publish_at_override := false;
    return new;
  end if;

  if new.scheduled_start_at is null then
    raise exception 'Scheduled exams require scheduled_start_at';
  end if;

  if new.duration_minutes <= 0 then
    raise exception 'Duration must be positive';
  end if;

  new.lobby_open_at :=
    new.scheduled_start_at - (new.lobby_offset_minutes * interval '1 minute');
  new.late_entry_until :=
    new.scheduled_start_at + (new.late_entry_minutes * interval '1 minute');
  new.scheduled_end_at :=
    new.scheduled_start_at + (new.duration_minutes * interval '1 minute');

  if coalesce(new.results_publish_at_override, false) then
    if new.results_publish_at is null then
      raise exception 'Custom results publish time is required';
    end if;
  else
    new.results_publish_at :=
      new.scheduled_end_at + (new.results_delay_minutes * interval '1 minute');
  end if;

  if new.lobby_open_at >= new.scheduled_start_at then
    raise exception 'Lobby must open before scheduled start';
  end if;

  if new.late_entry_until > new.scheduled_end_at then
    raise exception 'Late entry window cannot extend past exam end';
  end if;

  -- Checked only when the timing changes, so exams already published early
  -- (before this rule) can still be edited in other ways.
  if new.results_publish_at < new.scheduled_end_at
     and (
       tg_op = 'INSERT'
       or new.results_publish_at is distinct from old.results_publish_at
       or new.scheduled_start_at is distinct from old.scheduled_start_at
       or new.duration_minutes is distinct from old.duration_minutes
     ) then
    raise exception 'Sonuçlar sınav bitmeden yayınlanamaz';
  end if;

  return new;
end;
$function$;

-- 2. "Publish now" only once the exam is over.
create or replace function public.admin_publish_exam_results(p_exam_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_exam public.exams%rowtype;
  v_row public.exams%rowtype;
begin
  if not private.is_admin() then
    raise exception 'Unauthorized';
  end if;

  select * into v_exam from public.exams where id = p_exam_id and exam_mode = 'scheduled';
  if not found then
    raise exception 'Scheduled exam not found';
  end if;

  if now() < v_exam.scheduled_end_at then
    raise exception 'Sonuçlar sınav bitmeden yayınlanamaz';
  end if;

  update public.exams
  set
    results_publish_at = now(),
    results_publish_at_override = true
  where id = p_exam_id
  returning * into v_row;

  return jsonb_build_object(
    'exam_id', v_row.id,
    'results_publish_at', v_row.results_publish_at,
    'results_published', true
  );
end;
$function$;
