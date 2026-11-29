-- Exam hall seating, kept on the server so every client shows the same plan:
-- * whoever enters takes the lowest free seat and keeps it while present;
-- * leaving frees the seat (release, or no heartbeat for 40 s), and the next
--   person to enter takes the first free seat. Nobody else ever moves.
create table public.lobby_seats (
  exam_id uuid not null references public.exams (id) on delete cascade,
  seat_no integer not null check (seat_no >= 1),
  user_id uuid not null references auth.users (id) on delete cascade,
  last_seen timestamptz not null default now(),
  primary key (exam_id, seat_no),
  unique (exam_id, user_id)
);
alter table public.lobby_seats enable row level security;
-- no policies: only the functions below read or write it

create index lobby_seats_user_idx on public.lobby_seats (user_id);

create or replace function private.lobby_seat_map(p_exam_id uuid)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select coalesce(jsonb_agg(jsonb_build_object('seat_no', s.seat_no, 'user_id', s.user_id) order by s.seat_no), '[]'::jsonb)
  from public.lobby_seats s
  where s.exam_id = p_exam_id and s.last_seen > now() - interval '40 seconds'
$function$;

-- Take (or keep) a seat and refresh the heartbeat. Returns my seat and the map.
create or replace function public.claim_lobby_seat(p_exam_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_seat integer;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;
  if not private.is_exam_lobby_member(p_exam_id) then
    raise exception 'Bu denemeye kayıtlı değilsiniz';
  end if;

  -- one seat change per exam at a time, so two people never get one seat
  perform pg_advisory_xact_lock(hashtextextended('lobby_seats:' || p_exam_id::text, 0));

  update public.lobby_seats set last_seen = now()
  where exam_id = p_exam_id and user_id = v_uid
    and last_seen > now() - interval '40 seconds'
  returning seat_no into v_seat;

  if v_seat is null then
    -- my old seat (if any) has gone stale: give it up like everyone else's
    delete from public.lobby_seats where exam_id = p_exam_id and user_id = v_uid;
    delete from public.lobby_seats
    where exam_id = p_exam_id and last_seen <= now() - interval '40 seconds';

    select min(n) into v_seat
    from generate_series(1, (select count(*) + 1 from public.lobby_seats where exam_id = p_exam_id)::integer) n
    where not exists (select 1 from public.lobby_seats s where s.exam_id = p_exam_id and s.seat_no = n);

    insert into public.lobby_seats (exam_id, seat_no, user_id) values (p_exam_id, v_seat, v_uid);
  end if;

  return jsonb_build_object('my_seat', v_seat, 'seats', private.lobby_seat_map(p_exam_id));
end;
$function$;

-- Leave the hall: the seat is free for the next person right away.
create or replace function public.release_lobby_seat(p_exam_id uuid)
returns void
language sql
security definer
set search_path to ''
as $function$
  delete from public.lobby_seats where exam_id = p_exam_id and user_id = auth.uid()
$function$;

revoke all on function private.lobby_seat_map(uuid) from public;
revoke all on function public.claim_lobby_seat(uuid) from public, anon;
revoke all on function public.release_lobby_seat(uuid) from public, anon;
grant execute on function public.claim_lobby_seat(uuid) to authenticated;
grant execute on function public.release_lobby_seat(uuid) to authenticated;
