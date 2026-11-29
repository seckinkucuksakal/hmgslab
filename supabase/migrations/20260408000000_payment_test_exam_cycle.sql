-- The payment test exam now really starts, so the last-seconds countdown (red
-- under 30 s, ticks, start chime) and the exam itself can be tried. It runs
-- in a loop: 1 minute countdown -> 3 minute exam -> 2 minutes to look at the
-- results -> everything for it is wiped (attempts, purchases, seats, chat) and
-- the next countdown starts.

-- Its schedule may be moved even after it started (only for this exam).
create or replace function private.guard_exam_lifecycle()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_has_attempts boolean;
  v_problems text[];
begin
  if tg_op = 'INSERT' then
    new.content_frozen_at := null;
    if new.is_active then
      v_problems := private.exam_publish_problems(new);
      raise exception 'Yayımlanamaz: %', array_to_string(v_problems, ' • ');
    end if;
    return new;
  end if;

  v_has_attempts := exists (
    select 1 from public.exam_attempts where exam_id = old.id
  );

  if (v_has_attempts
      or (old.exam_mode = 'scheduled' and old.scheduled_start_at <= now()))
     and old.test_kind is distinct from 'payment' then
    if new.duration_minutes is distinct from old.duration_minutes
       or new.exam_mode is distinct from old.exam_mode
       or new.scheduled_start_at is distinct from old.scheduled_start_at
       or new.lobby_offset_minutes is distinct from old.lobby_offset_minutes
       or new.late_entry_minutes is distinct from old.late_entry_minutes
       or new.results_delay_minutes is distinct from old.results_delay_minutes then
      raise exception 'Başlamış sınavın süresi, türü veya takvimi değiştirilemez';
    end if;
  end if;

  if not old.is_active and new.is_active then
    v_problems := private.exam_publish_problems(new);
    if array_length(v_problems, 1) > 0 then
      raise exception 'Yayımlanamaz: %', array_to_string(v_problems, ' • ');
    end if;
    perform private.build_exam_snapshots(new.id);
    new.content_frozen_at := now();
  elsif old.is_active and not new.is_active and not v_has_attempts then
    delete from public.exam_question_snapshots where exam_id = new.id;
    new.content_frozen_at := null;
  elsif coalesce(current_setting('hmgs.internal_freeze', true), '') <> 'on' then
    new.content_frozen_at := old.content_frozen_at;
  end if;

  return new;
end;
$function$;

create or replace function private.roll_payment_test_exams()
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_ids uuid[];
begin
  -- cycles that are over: the exam ended at least 2 minutes ago
  select array_agg(id) into v_ids
  from public.exams
  where test_kind = 'payment' and exam_mode = 'scheduled'
    and scheduled_end_at + interval '2 minutes' <= now();

  if v_ids is null then
    return;
  end if;

  delete from public.exam_attempts where exam_id = any (v_ids);
  delete from public.exam_enrollments where exam_id = any (v_ids);
  delete from public.lobby_seats where exam_id = any (v_ids);
  delete from public.lobby_messages where exam_id = any (v_ids);

  update public.exams
  set scheduled_start_at = date_trunc('second', now()) + interval '60 seconds'
  where id = any (v_ids);
end;
$function$;
revoke all on function private.roll_payment_test_exams() from public;
