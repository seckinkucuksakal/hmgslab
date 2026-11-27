import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getPerformanceErrorMessage, getUserPerformanceAnalytics } from '../lib/performance'
import { fetchSubjects, orderSubjects } from '../lib/subject-catalog'
import { formatIstanbulDateTimeShort } from '../lib/istanbul-time'
import { supabase } from '../lib/supabase'
import type { UserPerformanceAnalytics } from '../types/performance'
import type { Subject, Topic } from '../types/question-bank'
import { PageLoading } from '../components/PageLoading'
import { LoadError } from '../components/LoadError'
import { panelClass } from '../components/result/status-styles'
import { OverviewScreen } from '../components/performance/OverviewScreen'
import { SubjectsScreen, type SubjectEntry } from '../components/performance/SubjectsScreen'
import { ExamsScreen } from '../components/performance/ExamsScreen'

type Screen = 'genel' | 'dersler' | 'denemeler'

const screens: { key: Screen; label: string }[] = [
  { key: 'genel', label: 'Genel' },
  { key: 'dersler', label: 'Dersler' },
  { key: 'denemeler', label: 'Denemeler' },
]

function parseScreen(value: string | null): Screen {
  return value === 'dersler' || value === 'denemeler' ? value : 'genel'
}

export function PerformansPage() {
  const [analytics, setAnalytics] = useState<UserPerformanceAnalytics | null>(null)
  const [catalog, setCatalog] = useState<Subject[] | null>(null)
  const [topics, setTopics] = useState<Topic[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const screen = parseScreen(searchParams.get('ekran'))
  const subjectParam = searchParams.get('ders')

  const load = useCallback(() => {
    getUserPerformanceAnalytics()
      .then((data) => {
        setAnalytics(data)
        setError(null)
      })
      .catch((err) => setError(getPerformanceErrorMessage(err)))
      .finally(() => setLoading(false))

    fetchSubjects()
      .then(setCatalog)
      .catch(() => setCatalog(null))

    supabase
      .from('topics')
      .select('id, subject_id, name, slug, sort_order, is_active, created_at')
      .order('sort_order', { ascending: true })
      .then(({ data }) => setTopics(data ?? []))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // Every standard subject is listed (even without answers), plus any
  // legacy subject that still has results.
  const entries = useMemo<SubjectEntry[]>(() => {
    const stats = analytics?.subjects ?? []
    const byId = new Map(stats.map((s) => [s.subject_id, s]))
    if (!catalog) {
      return stats.map((s) => ({ subject_id: s.subject_id, subject_name: s.subject_name, stat: s }))
    }
    const standard = orderSubjects(catalog).filter((s) => s.is_standard)
    const list: SubjectEntry[] = standard.map((s) => ({
      subject_id: s.id,
      subject_name: s.name,
      stat: byId.get(s.id) ?? null,
    }))
    const listed = new Set(list.map((e) => e.subject_id))
    for (const s of stats) {
      if (!listed.has(s.subject_id)) list.push({ subject_id: s.subject_id, subject_name: s.subject_name, stat: s })
    }
    return list
  }, [analytics, catalog])

  const openScreen = (next: Screen, subjectId: string | null = null) => {
    const params = new URLSearchParams()
    if (next !== 'genel') params.set('ekran', next)
    if (next === 'dersler' && subjectId) params.set('ders', subjectId)
    setSearchParams(params, { replace: next === screen })
    window.scrollTo({ top: 0 })
  }

  if (loading) return <PageLoading label="Performans yükleniyor…" />

  if (error) {
    return (
      <LoadError
        message={error}
        onRetry={() => {
          setLoading(true)
          setError(null)
          load()
        }}
      />
    )
  }

  const pending = analytics?.pending_exams ?? []

  if (!analytics?.has_data) {
    return (
      <div>
        <h1 className="text-xl font-bold tracking-tight text-gray-900 dark:text-slate-100">Performans</h1>
        <div className={`${panelClass} mt-4 px-6 py-12 text-center`}>
          {pending.length > 0 ? (
            <>
              <p className="text-lg font-semibold text-gray-900 dark:text-slate-100">Sonuçların bekleniyor</p>
              <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">
                {pending[0].exam_title} · {formatIstanbulDateTimeShort(pending[0].results_publish_at)}
              </p>
            </>
          ) : (
            <>
              <p className="text-lg font-semibold text-gray-900 dark:text-slate-100">Henüz veri yok</p>
              <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">
                İlk denemeni çöz, gelişimin burada görünsün.
              </p>
              <Link
                to="/denemeler"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400"
              >
                Deneme çöz <span aria-hidden>→</span>
              </Link>
            </>
          )}
        </div>
      </div>
    )
  }

  return (
    <div>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-gray-900 dark:text-slate-100">Performans</h1>
          <p className="truncate text-xs text-gray-500 dark:text-slate-400">
            {analytics.overview?.completed_exams ?? 0} denemeye göre
            {pending.length > 0 && ` · ${pending.length} sonuç bekleniyor`}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Performans ekranı"
          className="grid w-full shrink-0 grid-cols-3 gap-1 rounded-full bg-gray-100 p-1 sm:inline-grid sm:w-auto dark:bg-slate-800"
        >
          {screens.map(({ key, label }) => {
            const active = screen === key
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => openScreen(key)}
                className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
                  active
                    ? 'bg-blue-600 text-white dark:bg-blue-500 dark:text-white'
                    : 'text-gray-600 hover:text-gray-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            )
          })}
        </div>
      </header>

      <div className="mt-4">
        {screen === 'genel' && (
          <OverviewScreen
            analytics={analytics}
            subjects={analytics.subjects}
            onOpenSubject={(id) => openScreen('dersler', id)}
            onOpenExams={() => openScreen('denemeler')}
          />
        )}
        {screen === 'dersler' && (
          <SubjectsScreen
            entries={entries}
            topics={topics}
            topicStats={analytics.topics}
            selectedId={subjectParam}
            onSelect={(id) => openScreen('dersler', id)}
          />
        )}
        {screen === 'denemeler' && (
          <ExamsScreen exams={analytics.recent_exams} pending={pending} />
        )}
      </div>
    </div>
  )
}
