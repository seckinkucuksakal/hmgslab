// Imports a prepared question file through public.import_question (service role only).
//
// Usage:
//   node scripts/import-questions.mjs data/import/<file>.json
//
// Needs VITE_SUPABASE_URL (from .env) and SUPABASE_SERVICE_ROLE_KEY (put it in
// .env.local, which git ignores; never in a VITE_* variable). Safe to re-run:
// questions whose text already exists in their subject are skipped.
import { createClient } from '@supabase/supabase-js'
import fs from 'node:fs'

function loadEnv(file) {
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '')
  }
}
loadEnv('.env.local')
loadEnv('.env')

const url = process.env.VITE_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const file = process.argv[2]
if (!url || !serviceKey || !file) {
  console.error('Needs VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (.env.local) and a JSON file argument.')
  process.exit(1)
}

const questions = JSON.parse(fs.readFileSync(file, 'utf8'))
const supabase = createClient(url, serviceKey, { auth: { persistSession: false } })

const tally = { inserted: 0, skipped: 0, failed: 0 }
const failures = []
for (const [i, q] of questions.entries()) {
  const { data, error } = await supabase.rpc('import_question', { p: q })
  if (error) {
    tally.failed++
    failures.push(`${q.subject} #${q.source_no ?? i + 1}: ${error.message}`)
  } else {
    tally[data.status]++
  }
  if ((i + 1) % 50 === 0) console.log(`${i + 1}/${questions.length} …`)
}

console.log(`\nDone: ${tally.inserted} inserted, ${tally.skipped} skipped (already present), ${tally.failed} failed.`)
for (const f of failures) console.log('  ✗', f)
process.exit(tally.failed ? 1 : 0)
