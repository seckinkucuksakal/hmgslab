// Per-exam enrollment, no-show forfeits, early publish and tightened grants.
export default async function run({ db, U, sql, q, chk, opts, std, topic, autoEnroll }) {
  await autoEnroll(false)

  const Q = (await q('adm', `select admin_create_question('${std}','${topic}','Q','e','easy',true,${opts('A')}) id`)).rows[0].id
  const save = async (o) =>
    (await q('adm', `select admin_save_exam(null,'${JSON.stringify({ title: 'X', duration_minutes: 30, is_active: true, ...o })}'::jsonb,array['${Q}']::uuid[]) id`)).rows[0].id
  const P = await save({ exam_mode: 'practice' })
  const P2 = await save({ exam_mode: 'practice' })
  const balance = async (who) => (await q(who, `select get_my_credits() j`)).rows[0].j.balance

  // enrollment is required and costs one credit
  let r = await q('a', `select start_exam_attempt('${P}') id`)
  chk('start without enrollment is refused', !r.ok && r.err.includes('kayıtlı değil'), r.err)
  chk('new user starts with one free credit', (await balance('a')) === 1)
  r = await q('a', `select enroll_in_exam('${P}') j`); chk('enrollment succeeds', r.ok, r.err)
  chk('enrollment spends the credit', (await balance('a')) === 0)
  r = await q('a', `select start_exam_attempt('${P}') id`); chk('start after enrollment works', r.ok, r.err)
  r = await q('a', `select enroll_in_exam('${P2}') j`)
  chk('no credit left: second enrollment refused', !r.ok && r.err.includes('Yetersiz'), r.err)

  // live exam no-show: the entry is lost, nothing is refunded
  const S = await save({ exam_mode: 'scheduled', scheduled_start_at: new Date(Date.now() + 86400e3).toISOString() })
  r = await q('c', `select enroll_in_exam('${S}') j`); chk('enroll in live exam', r.ok, r.err)
  await sql(`alter table exams disable trigger exams_guard_lifecycle;
    update exams set scheduled_start_at = now() - interval '2 hours', results_publish_at_override = false where id = '${S}';
    alter table exams enable trigger exams_guard_lifecycle`)
  chk('no-show is not refunded', (await balance('c')) === 0)
  chk('no-show enrollment stays used (not refunded)',
    (await db.query(`select status from exam_enrollments where user_id='${U.c}' and exam_id='${S}'`)).rows[0].status === 'active')
  r = await q('c', `select start_scheduled_exam_attempt('${S}') id`)
  chk('no-show cannot enter after the window', !r.ok, r.err)

  // results can never be scheduled before the exam ends
  r = await sql(`insert into exams (title, duration_minutes, exam_mode, scheduled_start_at, results_publish_at, results_publish_at_override)
    values ('early', 30, 'scheduled', now() + interval '1 day', now() + interval '1 day 10 minutes', true)`).then(() => ({ ok: true }), (e) => ({ ok: false, err: e.message }))
  chk('custom results time before the end is refused', !r.ok && r.err.includes('sınav bitmeden'), r.err)

  // grants: anon reads nothing, users only write what the app writes
  const anon = (text) =>
    db.exec(`set role anon`).then(() => db.query(text)).then(
      () => ({ ok: true }), (e) => ({ ok: false, err: e.message }),
    ).finally(() => db.exec('reset role'))
  r = await anon(`select id from exams limit 1`); chk('anon cannot read exams', !r.ok, r.err)
  r = await anon(`select id from profiles limit 1`); chk('anon cannot read profiles', !r.ok, r.err)
  r = await q('a', `update profiles set role = 'admin' where id = '${U.a}'`)
  chk('user cannot write profiles.role at all', !r.ok && r.err.includes('permission denied'), r.err)
  r = await q('a', `update profiles set display_name = 'Yeni' where id = '${U.a}'`)
  chk('user can still change own display name', r.ok, r.err)
  r = await q('a', `update exams set title = 'hack' where id = '${P}'`)
  chk('user cannot write exam titles', !r.ok && r.err.includes('permission denied'), r.err)
  r = await q('a', `insert into question_options (question_id, option_key, option_text, is_correct, sort_order) values ('${Q}','F','x',false,6)`)
  chk('user cannot insert answer options', !r.ok && r.err.includes('permission denied'), r.err)

  // the admin question list archives questions with a direct is_active update
  r = await q('adm', `update questions set is_active = false where id = '${Q}' returning id`)
  chk('admin can archive a question', r.ok && r.rows.length === 1, r.err)
  r = await q('a', `update questions set is_active = true where id = '${Q}' returning id`)
  chk('non-admin cannot re-activate it (RLS)', r.ok && r.rows.length === 0, r.err)
  r = await q('adm', `update questions set question_text = 'x' where id = '${Q}'`)
  chk('question text still not directly writable', !r.ok && r.err.includes('permission denied'), r.err)

  // the admin exam list publishes with a direct is_active update
  const Q2 = (await q('adm', `select admin_create_question('${std}','${topic}','Q2','e','easy',true,${opts('B')}) id`)).rows[0].id
  const D = (await q('adm', `select admin_save_exam(null,'${JSON.stringify({ title: 'Taslak', duration_minutes: 30, is_active: false, exam_mode: 'practice' })}'::jsonb,array['${Q2}']::uuid[]) id`)).rows[0].id
  r = await q('adm', `update exams set is_active = true where id = '${D}' returning content_frozen_at`)
  chk('admin publishes a draft from the list', r.ok && r.rows[0]?.content_frozen_at, r.err)
  r = await q('adm', `update exams set is_active = false where id = '${D}' returning id`)
  chk('admin unpublishes it again', r.ok && r.rows.length === 1, r.err)

  // deleting exams: only empty drafts, only admins
  r = await q('a', `select admin_delete_exam('${D}')`)
  chk('non-admin cannot delete an exam', !r.ok && r.err.includes('Unauthorized'), r.err)
  r = await q('adm', `select admin_delete_exam('${P}')`)
  chk('published exam cannot be deleted', !r.ok && r.err.includes('yayındaki'), r.err)
  await sql(`update exams set is_active = false where id = '${P}'`)
  r = await q('adm', `select admin_delete_exam('${P}')`)
  chk('draft with enrollments/results cannot be deleted', !r.ok && r.err.includes('Silinemez'), r.err)
  r = await q('adm', `select admin_delete_exam('${D}') title`)
  chk('empty draft is deleted', r.ok && r.rows[0].title === 'Taslak', r.err)
  chk('its questions stay in the bank', (await db.query(`select count(*)::int n from questions where id = '${Q2}'`)).rows[0].n === 1)

  // display names: at most 20 characters
  r = await q('a', `update profiles set display_name = '${'x'.repeat(21)}' where id = '${U.a}'`)
  chk('21-character display name refused', !r.ok && r.err.includes('profiles_display_name_length'), r.err)
  r = await q('a', `update profiles set display_name = '${'x'.repeat(20)}' where id = '${U.a}'`)
  chk('20-character display name accepted', r.ok, r.err)
  await sql(`insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-4000-8000-0000000000d1', 'long@example.test', '{"display_name": "  Çok Uzun Bir Görünen Ad Burada Duruyor  "}')`)
  const signupName = (await db.query(`select display_name from profiles where id = '00000000-0000-4000-8000-0000000000d1'`)).rows[0]?.display_name
  chk('long sign-up name is trimmed and cut to 20', signupName === 'Çok Uzun Bir Görünen', JSON.stringify(signupName))

  await autoEnroll(true)
}
