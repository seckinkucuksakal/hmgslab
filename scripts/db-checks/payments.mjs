// PayTR order hooks: only the service role (the paytr-callback function) may
// mark orders paid/failed; payment enrolls the user exactly once.
export default async function run({ db, U, q, chk, opts, std, topic, autoEnroll }) {
  await autoEnroll(false)

  const Q = (await q('adm', `select admin_create_question('${std}','${topic}','Q','e','easy',true,${opts('A')}) id`)).rows[0].id
  const E = (await q('adm', `select admin_save_exam(null,'${JSON.stringify({ title: 'Paid', duration_minutes: 30, is_active: true, exam_mode: 'practice' })}'::jsonb,array['${Q}']::uuid[]) id`)).rows[0].id

  const asService = async (text) => {
    await db.exec('set role service_role')
    try { return { ok: true, rows: (await db.query(text)).rows } }
    catch (e) { return { ok: false, err: e.message } }
    finally { await db.exec('reset role') }
  }
  const order = async (who) => (await q(who, `select create_exam_order('${E}') j`)).rows[0].j
  const enrolled = async (uid) =>
    (await db.query(`select count(*)::int n from exam_enrollments where user_id='${uid}' and exam_id='${E}' and status='active'`)).rows[0].n === 1

  // only the service role may call the hooks
  const o1 = await order('a')

  // distance-selling consent is recorded on the buyer's own pending order only
  let c = await q('a', `select accept_order_terms('${o1.id}', '2026-11-28')`)
  chk('buyer records consent on own order', c.ok, c.err)
  const consent = (await db.query(`select terms_accepted_at is not null ok, terms_version v from credit_orders where id='${o1.id}'`)).rows[0]
  chk('consent time and version stored', consent.ok && consent.v === '2026-11-28', JSON.stringify(consent))
  c = await q('b', `select accept_order_terms('${o1.id}', '2026-11-28')`)
  chk("another user cannot record consent on someone else's order", !c.ok, c.err)
  c = await q('a', `select accept_order_terms('${o1.id}', '  ')`)
  chk('blank terms version refused', !c.ok, c.err)
  const oid1 = o1.id.replaceAll('-', '')
  let r = await q('a', `select paytr_order_paid('${o1.id}','${oid1}',${o1.amount_kurus})`)
  chk('users cannot mark their own order paid', !r.ok && r.err.includes('permission denied'), r.err)
  r = await q('a', `select paytr_order_failed('${o1.id}')`)
  chk('users cannot mark orders failed', !r.ok && r.err.includes('permission denied'), r.err)

  // underpayment is refused, then a correct payment enrolls once
  r = await asService(`select paytr_order_paid('${o1.id}','${oid1}',${o1.amount_kurus - 1})`)
  chk('lower amount than the order is refused', !r.ok && r.err.includes('düşük'), r.err)
  r = await asService(`select paytr_order_paid('${o1.id}','${oid1}',${o1.amount_kurus}) j`)
  chk('service role marks the order paid', r.ok && r.rows[0].j.status === 'paid', r.err)
  chk('payment enrolls the user in the exam', await enrolled(U.a))
  r = await asService(`select paytr_order_paid('${o1.id}','${oid1}',${o1.amount_kurus}) j`)
  chk('duplicate notification is harmless', r.ok, r.err)
  const purchases = (await db.query(`select count(*)::int n from credit_ledger where order_id='${o1.id}' and reason='purchase'`)).rows[0].n
  chk('credit added exactly once', purchases === 1, String(purchases))
  r = await q('a', `select start_exam_attempt('${E}') id`); chk('paid user can start the exam', r.ok, r.err)

  // failed, then a late success (money taken) is still honoured
  const o2 = await order('b')
  r = await asService(`select paytr_order_failed('${o2.id}')`); chk('failed notification stored', r.ok, r.err)
  chk('order is failed', (await db.query(`select status from credit_orders where id='${o2.id}'`)).rows[0].status === 'failed')
  chk('failed payment does not enroll', !(await enrolled(U.b)))
  r = await asService(`select paytr_order_paid('${o2.id}','${o2.id.replaceAll('-', '')}',${o2.amount_kurus}) j`)
  chk('late success after failure is honoured', r.ok && r.rows[0].j.status === 'paid', r.err)
  chk('late success enrolls the user', await enrolled(U.b))

  await autoEnroll(true)
}
