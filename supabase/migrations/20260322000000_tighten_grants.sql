-- Defence in depth: RLS already blocks these, but the roles should not hold
-- privileges the app never uses.

-- 1. Signed-out visitors (anon) never read or write tables directly; every
--    policy is for authenticated users only.
revoke all on all tables in schema public from anon;

-- 2. Functions that should not be callable without signing in.
--    rls_auto_enable is an event-trigger helper, never an API call.
--    It is created by Supabase, not by these migrations, so only if present.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end
$$;
revoke execute on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;

-- 3. Pin search_path on the last function without one (pure arithmetic).
alter function private.compute_exam_score(integer, integer) set search_path = '';

-- 4. Signed-in users only write through security-definer RPCs, except:
--    profiles (display_name, show_in_leaderboard: profile settings) and the
--    admin screens' direct writes to exams.is_active, topics and subjects.
--    Column grants survive a table-level REVOKE, so drop them per column.
do $$
declare
  r record;
begin
  for r in
    select c.table_name, c.column_name
    from information_schema.columns c
    where c.table_schema = 'public'
      and c.table_name in ('profiles', 'questions', 'question_options', 'exam_questions', 'exams')
  loop
    execute format('revoke insert (%I), update (%I) on public.%I from authenticated',
      r.column_name, r.column_name, r.table_name);
  end loop;
end
$$;

revoke insert, update, delete on public.profiles from authenticated;
revoke insert, update, delete on public.questions from authenticated;
revoke insert, update, delete on public.question_options from authenticated;
revoke insert, update, delete on public.exam_questions from authenticated;
revoke insert, update, delete on public.exams from authenticated;

grant update (display_name, show_in_leaderboard) on public.profiles to authenticated;
grant update (is_active) on public.exams to authenticated;
