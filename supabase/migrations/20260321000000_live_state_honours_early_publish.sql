-- An admin can publish a live exam's results before its scheduled end
-- (admin_publish_exam_results sets results_publish_at = now()). The live state
-- only compared the clock with the schedule, so such an exam still showed
-- "Devam Ediyor" until scheduled_end_at. Once the exam has started and its
-- results are out, the state is results_published.
create or replace function private.compute_exam_live_state(p_exam public.exams, p_now timestamptz default now())
returns text
language plpgsql
immutable
set search_path to ''
as $function$
begin
  if p_exam.exam_mode <> 'scheduled' then return 'practice'; end if;
  if p_now < p_exam.lobby_open_at then return 'upcoming';
  elsif p_now < p_exam.scheduled_start_at then return 'lobby_open';
  elsif p_exam.results_publish_at is not null and p_now >= p_exam.results_publish_at then
    return 'results_published';
  elsif p_now < p_exam.late_entry_until then return 'in_progress_entry_open';
  elsif p_now < p_exam.scheduled_end_at then return 'in_progress_entry_closed';
  elsif p_now < p_exam.results_publish_at then return 'results_pending';
  else return 'results_published'; end if;
end; $function$;
