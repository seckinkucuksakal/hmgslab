-- Display names are at most 20 characters, so they always fit the header,
-- the exam hall and the leaderboard. (Longest existing name: 16.)

-- Sign-up copies the name from auth metadata, which the client controls:
-- trim and cut it instead of letting a long name fail the whole sign-up.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 20)
  );
  return new;
end;
$function$;

alter table public.profiles
  add constraint profiles_display_name_length check (char_length(display_name) <= 20);
