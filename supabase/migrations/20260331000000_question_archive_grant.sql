-- The admin question list archives / re-activates a question by updating
-- questions.is_active directly. 20260322000000_tighten_grants removed every
-- write privilege on questions, which broke that button. Allow only this
-- column; the "Admins manage questions" RLS policy still limits it to admins.
grant update (is_active) on public.questions to authenticated;
