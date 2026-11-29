// Admin-only test exams: hidden from everyone else, free direct entry for
// admins, and the payment test exam keeps rolling.
export default async function run({ U, sql, q, chk, opts, std, topic }) {
  const Q = (await q('adm', `select admin_create_question('${std}','${topic}','Q','e','easy',true,${opts('A')}) id`)).rows[0].id
  const save = async (body) =>
    (await q('adm', `select admin_save_exam(null,'${JSON.stringify(body)}'::jsonb,array['${Q}']::uuid[]) id`)).rows[0].id
  const direct = await save({ title: 'Direkt test', duration_minutes: 20, is_active: true, exam_mode: 'practice' })
  const pay = await save({
    title: 'Ödeme testi', duration_minutes: 30, is_active: true, exam_mode: 'scheduled',
    scheduled_start_at: new Date(Date.now() + 3600_000).toISOString(), lobby_offset_minutes: 30,
  })
  const normal = await save({ title: 'Normal', duration_minutes: 20, is_active: true, exam_mode: 'practice' })
  await sql(`update exams set test_kind = 'direct' where id = '${direct}'; update exams set test_kind = 'payment' where id = '${pay}'`)

  const list = async (who) => (await q(who, `select get_student_exam_list() j`)).rows[0].j
  const userList = await list('a')
  chk('students do not see test exams', userList.length === 1 && userList[0].id === normal, JSON.stringify(userList.map((e) => e.title)))
  chk('normal exams stay open for enrollment', userList[0].can_enroll === true && userList[0].is_enrolled === false, JSON.stringify(userList[0]))
  const adminList = await list('adm')
  chk('admins see test exams', adminList.length === 3, JSON.stringify(adminList.map((e) => e.title)))
  const n = adminList.find((e) => e.id === normal)
  chk('normal exams stay open for admins too', n.can_enroll === true && n.is_enrolled === false, JSON.stringify(n))
  const d = adminList.find((e) => e.id === direct)
  chk('admins can start the direct test exam without paying', d.is_enrolled && d.can_enter_exam && d.is_test)
  const p = adminList.find((e) => e.id === pay)
  chk('payment test exam is for sale to admins', p.can_enroll && !p.is_enrolled)

  let r = await q('adm', `select start_exam_attempt('${direct}') id`)
  chk('admin enters the direct test exam', r.ok, r.err)

  r = await q('a', `select create_exam_order('${pay}')`)
  chk('students cannot buy a test exam', !r.ok)
  r = await q('a', `select start_exam_attempt('${direct}')`)
  chk('students cannot enter a test exam', !r.ok)
  r = await q('adm', `select create_exam_order('${pay}') j`)
  chk('admins can buy the payment test exam', r.ok, r.err)

  r = await sql(`insert into exam_enrollments (user_id, exam_id, status, charged) values ('${U.a}','${pay}','active',false)`).then(() => ({ ok: true }), (e) => ({ ok: false, err: e.message }))
  chk('no enrollment row for students on test exams', !r.ok)

  // a cycle that is still running is left alone
  await sql(`insert into exam_enrollments (user_id, exam_id, status, charged) values ('${U.adm}','${pay}','active',true)`)
  const before = (await sql(`select scheduled_start_at s from exams where id = '${pay}'`))[0].rows[0].s
  await sql(`select private.roll_payment_test_exams()`)
  const same = (await sql(`select scheduled_start_at s from exams where id = '${pay}'`))[0].rows[0].s
  chk('running cycle is not moved', String(before) === String(same))

  // the exam started, someone took it, and it ended over 2 minutes ago
  await sql(`update exams set scheduled_start_at = now() - interval '40 minutes' where id = '${pay}'`)
  await sql(`insert into exam_attempts (user_id, exam_id, duration_minutes_snapshot, status) values ('${U.adm}','${pay}',30,'submitted')`)
  r = await sql(`update exams set duration_minutes = 31 where id = '${pay}'`).then(() => ({ ok: true }), (e) => ({ ok: false, err: e.message }))
  chk('payment test exam schedule may change after start', r.ok, r.err)
  await sql(`update exams set duration_minutes = 30 where id = '${pay}'`)
  await sql(`select private.roll_payment_test_exams()`)
  const row = (await sql(`select extract(epoch from scheduled_start_at - now())::int s from exams where id = '${pay}'`))[0].rows[0]
  chk('next countdown starts at one minute', row.s >= 55 && row.s <= 60, JSON.stringify(row))
  const left = (await sql(`select (select count(*) from exam_enrollments where exam_id = '${pay}') + (select count(*) from exam_attempts where exam_id = '${pay}') n`))[0].rows[0].n
  chk('finished cycle wiped: purchases and attempts', Number(left) === 0, String(left))


  // result announcements: my finished live exams, with their publish time
  await sql(`update exams set scheduled_start_at = now() - interval '40 minutes' where id = '${pay}'`)
  await sql(`insert into exam_attempts (user_id, exam_id, duration_minutes_snapshot, status, submitted_at) values ('${U.adm}','${pay}',30,'submitted', now())`)
  const rel = (await q('adm', `select get_my_result_releases() j`)).rows[0].j
  chk('releases list my finished live exam', rel.items.length === 1 && rel.items[0].exam_id === pay && !!rel.server_now, JSON.stringify(rel))
  const relA = (await q('a', `select get_my_result_releases() j`)).rows[0].j
  chk('others get nothing', relA.items.length === 0)
}
