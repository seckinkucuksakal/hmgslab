-- Performance: evaluate auth.uid() once per query instead of once per row
-- (Supabase linter 0003_auth_rls_initplan), and drop a duplicate index
-- (linter 0009_duplicate_index). Policy logic is unchanged.

alter policy "Users can read own profile" on public.profiles
  using ((select auth.uid()) = id);

alter policy "Users can update own profile" on public.profiles
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

alter policy "Users read own exam attempts" on public.exam_attempts
  using (user_id = (select auth.uid()));

alter policy "Users read own attempt questions" on public.attempt_questions
  using (
    exists (
      select 1
      from public.exam_attempts ea
      where ea.id = attempt_questions.attempt_id
        and ea.user_id = (select auth.uid())
    )
  );

alter policy "Users read own attempt answers" on public.attempt_answers
  using (
    exists (
      select 1
      from public.exam_attempts ea
      where ea.id = attempt_answers.attempt_id
        and ea.user_id = (select auth.uid())
    )
  );

-- Identical to exam_attempts_user_submitted_at_idx.
drop index if exists public.exam_attempts_user_submitted_idx;
