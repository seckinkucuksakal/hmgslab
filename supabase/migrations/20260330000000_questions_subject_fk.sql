-- questions.subject_id never had its own foreign key (only the composite
-- (topic_id, subject_id) -> topics). PostgREST therefore could not resolve
-- the "subjects(name)" embed used by the admin question list and the exam
-- editor's question picker, and answered 400. Add the direct link; the
-- covering index questions_subject_id_idx already exists.
alter table public.questions
  add constraint questions_subject_id_fkey
  foreign key (subject_id) references public.subjects (id);

notify pgrst, 'reload schema';
