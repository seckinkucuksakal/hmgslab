-- A live exam entry is used up once the late-entry window (scheduled start +
-- late_entry_minutes, 10 by default) closes. Users who did not enter by then
-- lose the entry: no credit is returned. start_scheduled_exam_attempt already
-- refuses new attempts after late_entry_until, so nothing else changes.
--
-- get_my_credits still calls this function, so it stays, but never refunds.
create or replace function private.refund_no_show_enrollments(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
begin
  return 0;
end;
$function$;
