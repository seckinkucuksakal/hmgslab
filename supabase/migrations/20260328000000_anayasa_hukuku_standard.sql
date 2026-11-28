-- Anayasa Hukuku becomes a standard HMGS subject (20 in total), first in the
-- official order (Hukuk Mesleklerine Giriş Sınavı ve İdari Yargı Ön Sınavı
-- Yönetmeliği, madde 9), as in the imported question bank.
--
-- sort_order is unique among standard subjects and was capped at 19, so:
-- widen the cap, park the current orders out of the way, then renumber.
alter table public.subjects drop constraint subjects_standard_sort_order_check;
update public.subjects set sort_order = sort_order + 100 where is_standard;

update public.subjects s
set is_standard = true, is_active = true, sort_order = v.sort_order
from (values
  ('anayasa-hukuku', 1),
  ('anayasa-yargisi', 2),
  ('idare-hukuku', 3),
  ('idari-yargilama-usulu', 4),
  ('medeni-hukuk', 5),
  ('borclar-hukuku', 6),
  ('ticaret-hukuku', 7),
  ('hukuk-yargilama-usulu', 8),
  ('icra-ve-iflas-hukuku', 9),
  ('ceza-hukuku', 10),
  ('ceza-yargilama-usulu', 11),
  ('is-ve-sosyal-guvenlik-hukuku', 12),
  ('vergi-hukuku', 13),
  ('vergi-usul-hukuku', 14),
  ('avukatlik-hukuku', 15),
  ('hukuk-felsefesi-ve-sosyolojisi', 16),
  ('turk-hukuk-tarihi', 17),
  ('milletlerarasi-hukuk', 18),
  ('milletlerarasi-ozel-hukuk', 19),
  ('genel-kamu-hukuku', 20)
) as v(slug, sort_order)
where s.slug = v.slug;

alter table public.subjects add constraint subjects_standard_sort_order_check
  check ((not is_standard) or (sort_order between 1 and 20));

-- The publish check no longer hard-codes the number of standard subjects.
create or replace function private.exam_publish_problems(p_exam public.exams)
returns text[]
language plpgsql
stable security definer
set search_path to ''
as $function$
declare
  v_problems text[] := array[]::text[];
  v_count integer;
  v_n integer;
begin
  if btrim(coalesce(p_exam.title, '')) = '' then
    v_problems := array_append(v_problems, 'Deneme başlığı boş olamaz');
  end if;

  if p_exam.duration_minutes is null or p_exam.duration_minutes <= 0 then
    v_problems := array_append(v_problems, 'Süre sıfırdan büyük olmalı');
  end if;

  select count(*) into v_count
  from public.exam_questions where exam_id = p_exam.id;

  if v_count = 0 then
    v_problems := array_append(v_problems, 'Denemede en az bir soru olmalı');
  end if;

  select count(*) into v_n
  from public.exam_questions eq
  join public.questions q on q.id = eq.question_id
  where eq.exam_id = p_exam.id and not q.is_active;
  if v_n > 0 then
    v_problems := array_append(v_problems, format('%s soru pasif durumda', v_n));
  end if;

  select count(*) into v_n
  from public.exam_questions eq
  join public.questions q on q.id = eq.question_id
  join public.subjects s on s.id = q.subject_id
  where eq.exam_id = p_exam.id and not s.is_standard;
  if v_n > 0 then
    v_problems := array_append(
      v_problems,
      format('%s sorunun dersi standart dersler kapsamı dışında (elle sınıflandırın)', v_n)
    );
  end if;

  select count(*) into v_n
  from public.exam_questions eq
  join public.questions q on q.id = eq.question_id
  where eq.exam_id = p_exam.id
    and (
      btrim(q.question_text) = ''
      or (select count(*) from public.question_options qo where qo.question_id = q.id) <> 5
      or (select count(*) from public.question_options qo
          where qo.question_id = q.id and qo.is_correct) <> 1
      or exists (select 1 from public.question_options qo
                 where qo.question_id = q.id and btrim(qo.option_text) = '')
    );
  if v_n > 0 then
    v_problems := array_append(
      v_problems,
      format('%s sorunun metni veya seçenekleri geçersiz (5 dolu seçenek ve tek doğru cevap gerekir)', v_n)
    );
  end if;

  if p_exam.exam_mode = 'scheduled' then
    if p_exam.scheduled_start_at is null then
      v_problems := array_append(v_problems, 'Başlangıç tarihi ve saati gerekli');
    elsif p_exam.scheduled_start_at <= now() then
      v_problems := array_append(v_problems, 'Başlangıç zamanı geçmişte; yayımlamak için ileri bir zaman seçin');
    end if;
  end if;

  return v_problems;
end;
$function$;
