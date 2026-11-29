-- Live exams I took whose results come out soon or came out in the last day.
-- The site uses it to announce results the moment they are published.
create or replace function public.get_my_result_releases()
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  return jsonb_build_object(
    'server_now', now(),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'attempt_id', r.attempt_id,
        'exam_id', r.exam_id,
        'exam_title', r.title,
        'results_publish_at', r.results_publish_at
      ) order by r.results_publish_at)
      from (
        select distinct on (e.id)
          a.id as attempt_id, e.id as exam_id, e.title, e.results_publish_at
        from public.exam_attempts a
        join public.exams e on e.id = a.exam_id
        where a.user_id = v_uid
          and a.status in ('submitted', 'expired')
          and e.exam_mode = 'scheduled'
          and e.results_publish_at is not null
          and e.results_publish_at > now() - interval '1 day'
        order by e.id, a.submitted_at desc nulls last, a.id desc
      ) r
    ), '[]'::jsonb)
  );
end;
$function$;

revoke all on function public.get_my_result_releases() from public, anon;
grant execute on function public.get_my_result_releases() to authenticated;
