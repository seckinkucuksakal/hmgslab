// Exam hall seating: first free seat, nobody moves, leaving frees the seat.
export default async function run({ db, U, sql, q, chk, opts, std, topic }) {
  const Q = (await q('adm', `select admin_create_question('${std}','${topic}','Q','e','easy',true,${opts('A')}) id`)).rows[0].id
  const E = (await q('adm', `select admin_save_exam(null,'${JSON.stringify({ title: 'Salon', duration_minutes: 30, is_active: true, exam_mode: 'practice' })}'::jsonb,array['${Q}']::uuid[]) id`)).rows[0].id
  for (const who of ['a', 'b', 'c']) await sql(`insert into exam_enrollments (user_id, exam_id, status, charged) values ('${U[who]}','${E}','active',false)`)
  const claim = async (who) => (await q(who, `select claim_lobby_seat('${E}') j`)).rows[0].j

  chk('first in takes seat 1', (await claim('a')).my_seat === 1)
  chk('second takes seat 2', (await claim('b')).my_seat === 2)
  chk('third takes seat 3', (await claim('c')).my_seat === 3)
  chk('heartbeat keeps the same seat', (await claim('a')).my_seat === 1)

  let r = await q('b', `select release_lobby_seat('${E}')`)
  chk('leaving releases the seat', r.ok, r.err)
  const map = (await claim('a')).seats
  chk('others keep their seats', JSON.stringify(map.map((s) => s.seat_no)) === '[1,3]', JSON.stringify(map))
  chk('returning user takes the first free seat (2)', (await claim('b')).my_seat === 2)

  // a seat with no heartbeat for 40 s counts as free
  await sql(`update lobby_seats set last_seen = now() - interval '1 minute' where exam_id = '${E}' and user_id = '${U.a}'`)
  r = await q('c', `select claim_lobby_seat('${E}') j`)
  chk('stale seat disappears from the map', !r.rows[0].j.seats.some((s) => s.seat_no === 1), JSON.stringify(r.rows[0].j.seats))
  chk('a back after a drop-out gets the first free seat again', (await claim('a')).my_seat === 1)

  r = await q('adm', `select claim_lobby_seat('${E}') j`)
  chk('admins can sit in too', r.ok, r.err)
  r = await q('a', `select * from lobby_seats`)
  chk('seat table not directly readable', !r.ok || r.rows.length === 0, r.err)
}
