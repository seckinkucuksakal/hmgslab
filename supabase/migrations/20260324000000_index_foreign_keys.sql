-- Cover every foreign key flagged by the Supabase performance advisor, so
-- deletes on the referenced tables and joins on these columns stay fast as
-- data grows. The tables are small today, so a plain CREATE INDEX is fine.
create index if not exists attempt_answers_question_id_idx on public.attempt_answers (question_id);
create index if not exists attempt_answers_selected_option_id_idx on public.attempt_answers (selected_option_id);
create index if not exists attempt_questions_question_id_idx on public.attempt_questions (question_id);
create index if not exists credit_ledger_enrollment_id_idx on public.credit_ledger (enrollment_id);
create index if not exists credit_ledger_exam_id_idx on public.credit_ledger (exam_id);
create index if not exists credit_ledger_package_id_idx on public.credit_ledger (package_id);
create index if not exists credit_orders_exam_id_idx on public.credit_orders (exam_id);
create index if not exists credit_orders_package_id_idx on public.credit_orders (package_id);
create index if not exists entitlements_plan_id_idx on public.entitlements (plan_id);
create index if not exists exam_question_snapshots_question_id_idx on public.exam_question_snapshots (question_id);
create index if not exists questions_topic_id_subject_id_idx on public.questions (topic_id, subject_id);
