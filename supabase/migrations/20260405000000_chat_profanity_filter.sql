-- Lobby chat profanity filter (Turkish + English). Messages are masked on the
-- server before they are stored, so nobody ever receives the original text and
-- the browser cannot skip it. A matched word becomes asterisks of equal length.
--
-- Each entry is a root, matched at the start of a word so Turkish suffixes are
-- caught too ("sik" -> "sikeceğim", "siktir"). Roots that start harmless words
-- carry a negative lookahead for those words ("göt" but not "götür", "sik"
-- but not "sikke"). Matching ignores case and common look-alikes: Turkish
-- letters and their ASCII forms (ş/s, ğ/g, ü/u, ç/c; ı also as i) and digits
-- or symbols (0 o, 1 i, 3 e, 4 a, 5 $ s, @ a). "i" does not stand for "ı", so
-- "sık", "sıkıntı" are never caught by "sik".

create table private.profanity_roots (
  root text primary key,
  -- regex appended after the root, e.g. a negative lookahead for clean words
  guard text not null default ''
);

insert into private.profanity_roots (root, guard) values
  -- Turkish. "sik" skips sikke, siklet, siklon, şikayet and the ASCII
  -- spellings of sıkıntı / sıkıcı; "göt" needs ö so English "got" and
  -- "götür-" stay clean; "piç" only as the word itself or with a few suffixes.
  ('amk', ''), ('amq', ''), ('aq', '(?![a-zçğıöşü])'), ('amına', ''), ('amcık', ''), ('amını', ''),
  ('sik', '(?!ke|kel|let|lon|ayet|inti|ici)'), ('yarrak', ''), ('yarak', ''), ('yarram', ''), ('dalyarak', ''),
  ('orospu', ''), ('orosbu', ''), ('oruspu', ''), ('kahpe', ''), ('fahişe', ''),
  ('piç', '(?=$|[^a-zçğıöşü]|ler|lik|im|in|sin)'), ('oç', '(?![a-zçğıöşü])'), ('ibne', ''), ('ipne', ''),
  ('göt', '(?!ür)'), ('pezevenk', ''), ('puşt', ''), ('gavat', ''), ('yavşak', ''), ('şerefsiz', ''),
  ('taşak', ''), ('daşak', ''), ('kaltak', ''), ('sürtük', ''), ('gerizekalı', ''), ('salak', ''),
  -- English
  ('fuck', ''), ('fck', ''), ('fuk', '(?![a-zçğıöşü])'), ('shit', ''), ('bitch', ''), ('btch', ''),
  ('asshole', ''), ('dick', '(?!er|ens|tion|tat)'), ('cunt', ''), ('bastard', ''),
  ('motherfucker', ''), ('whore', ''), ('slut', ''), ('pussy', ''), ('cock', '(?!pit|tail|roach|atoo)'),
  ('fag', '(?!ot)'), ('faggot', ''), ('nigger', ''), ('nigga', ''), ('retard', ''),
  ('wanker', ''), ('twat', ''), ('prick', '(?!l)'), ('dumbass', ''), ('jackass', '');

-- Root -> regex that also matches case variants and look-alike characters.
create or replace function private.profanity_pattern(p_root text, p_guard text)
returns text
language plpgsql
immutable
set search_path to ''
as $function$
declare
  v_out text := '';
  v_ch text;
begin
  foreach v_ch in array regexp_split_to_array(lower(p_root), '') loop
    v_out := v_out || case v_ch
      when 'a' then '[aA4@]'
      when 'b' then '[bB8]'
      when 'c' then '[cCçÇ]'
      when 'ç' then '[çÇcC]'
      when 'e' then '[eE3]'
      when 'g' then '[gGğĞ9]'
      when 'ğ' then '[ğĞgG]'
      when 'i' then '[iIİ1!|]'
      when 'ı' then '[ıIiİ1!|]'
      when 'o' then '[oO0]'
      when 'ö' then '[öÖ0]'
      when 's' then '[sSşŞ5$]'
      when 'ş' then '[şŞsS5$]'
      when 't' then '[tT7]'
      when 'u' then '[uUüÜ]'
      when 'ü' then '[üÜuU]'
      when 'k' then '[kKqQ]'
      when 'q' then '[qQkK]'
      when 'l' then '[lL1|]'
      else '[' || v_ch || upper(v_ch) || ']'
    end;
  end loop;
  -- start of a word (no letter before), the root, its guard, then the rest
  -- of the word (suffixes) up to the next non-letter
  return '(^|[^a-zA-ZçğıöşüÇĞİÖŞÜ0-9])(' || v_out || p_guard || '[a-zA-ZçğıöşüÇĞİÖŞÜ0-9*]*)';
end;
$function$;

create or replace function private.mask_profanity(p_text text)
returns text
language plpgsql
stable
set search_path to ''
as $function$
declare
  v_text text := coalesce(p_text, '');
  v_pattern text;
  v_match text[];
  v_guard integer := 0;
begin
  for v_pattern in
    select private.profanity_pattern(root, guard) from private.profanity_roots order by length(root) desc
  loop
    loop
      v_match := regexp_match(v_text, v_pattern, 'i');
      exit when v_match is null or v_guard > 200;
      v_guard := v_guard + 1;
      -- replace the first occurrence: keep the separator, star out the word
      v_text := regexp_replace(v_text, v_pattern, '\1' || repeat('*', char_length(v_match[2])), 'i');
    end loop;
  end loop;
  return v_text;
end;
$function$;

revoke all on function private.profanity_pattern(text, text) from public;
revoke all on function private.mask_profanity(text) from public;

-- Chat: mask before storing.
create or replace function public.send_lobby_message(p_exam_id uuid, p_body text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_exam public.exams;
  v_body text := btrim(coalesce(p_body, ''));
  v_msg public.lobby_messages;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  select * into v_exam from public.exams where id = p_exam_id and is_active;
  if not found then
    raise exception 'Deneme bulunamadı';
  end if;

  if not private.is_exam_lobby_member(p_exam_id) then
    raise exception 'Bu denemeye kayıtlı değilsiniz';
  end if;

  if not private.lobby_chat_open(v_exam) then
    raise exception 'Sohbet yalnızca sınav başlamadan önce açıktır';
  end if;

  if char_length(v_body) = 0 then
    raise exception 'Mesaj boş olamaz';
  end if;
  if char_length(v_body) > 300 then
    raise exception 'Mesaj en fazla 300 karakter olabilir';
  end if;

  if exists (
    select 1 from public.lobby_messages
    where exam_id = p_exam_id and user_id = v_uid
      and created_at > now() - interval '2 seconds'
  ) then
    raise exception 'Çok hızlı mesaj gönderiyorsunuz';
  end if;

  v_body := private.mask_profanity(v_body);

  insert into public.lobby_messages (exam_id, user_id, display_name, body)
  values (p_exam_id, v_uid, coalesce(private.lobby_name(v_uid, false), 'Kullanıcı'), v_body)
  returning * into v_msg;

  return jsonb_build_object(
    'id', v_msg.id,
    'user_id', v_msg.user_id,
    'display_name', v_msg.display_name,
    'body', v_msg.body,
    'created_at', v_msg.created_at
  );
end;
$function$;

-- Messages already stored are cleaned too.
update public.lobby_messages set body = private.mask_profanity(body)
where body is distinct from private.mask_profanity(body);
