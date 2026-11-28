-- Bulk question import (scripts/import-questions.mjs). Service role only.
-- One call = one question, atomic: finds the standard subject, creates the
-- topic if needed, skips a question whose text already exists in that
-- subject, then inserts the question with its five options.
--
-- Payload: { subject_slug, topic, topic_slug, question_text, explanation,
--            difficulty, options: [{ option_key, option_text, is_correct, sort_order }] }
-- Returns: { status: 'inserted' | 'skipped', question_id }
create or replace function public.import_question(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_subject uuid;
  v_topic uuid;
  v_question uuid;
  v_text text := btrim(p ->> 'question_text');
begin
  select id into v_subject from public.subjects
  where slug = p ->> 'subject_slug' and is_standard;
  if v_subject is null then
    raise exception 'Standart ders bulunamadı: %', p ->> 'subject_slug';
  end if;

  if coalesce(v_text, '') = '' then
    raise exception 'Soru metni boş';
  end if;
  if jsonb_array_length(coalesce(p -> 'options', '[]'::jsonb)) <> 5 then
    raise exception 'Beş seçenek gerekli';
  end if;

  select id into v_question from public.questions
  where subject_id = v_subject and question_text = v_text
  limit 1;
  if v_question is not null then
    return jsonb_build_object('status', 'skipped', 'question_id', v_question);
  end if;

  select id into v_topic from public.topics
  where subject_id = v_subject and slug = p ->> 'topic_slug';
  if v_topic is null then
    insert into public.topics (subject_id, name, slug, sort_order, is_active)
    values (
      v_subject,
      btrim(p ->> 'topic'),
      p ->> 'topic_slug',
      (select coalesce(max(sort_order), 0) + 1 from public.topics where subject_id = v_subject),
      true
    )
    returning id into v_topic;
  end if;

  insert into public.questions (subject_id, topic_id, question_text, explanation, difficulty, is_active)
  values (
    v_subject,
    v_topic,
    v_text,
    nullif(btrim(p ->> 'explanation'), ''),
    coalesce(p ->> 'difficulty', 'medium'),
    true
  )
  returning id into v_question;

  insert into public.question_options (question_id, option_key, option_text, is_correct, sort_order)
  select v_question, o ->> 'option_key', btrim(o ->> 'option_text'), (o ->> 'is_correct')::boolean, (o ->> 'sort_order')::integer
  from jsonb_array_elements(p -> 'options') o;

  return jsonb_build_object('status', 'inserted', 'question_id', v_question);
end;
$function$;

revoke all on function public.import_question(jsonb) from public, anon, authenticated;
grant execute on function public.import_question(jsonb) to service_role;
