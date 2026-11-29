import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LoadError } from '../components/LoadError'
import { UpcomingExamCountdown } from '../components/home/UpcomingExamCountdown'
import { AnswerBar, ScoreRing } from '../components/result/ResultVisuals'
import { panelClass } from '../components/result/status-styles'
import { useAuth } from '../hooks/useAuth'
import { useFillViewport } from '../hooks/useFillViewport'
import { useProfile } from '../hooks/useProfile'
import { fetchRecentAttemptResults } from '../lib/exam-review'
import { formatExamScore } from '../lib/exam-score'
import { HMGS_PASSING_SCORE } from '../lib/hmgs'
import { formatIstanbulDateTimeShort } from '../lib/istanbul-time'
import { getUserPerformanceAnalytics } from '../lib/performance'
import { fromHere, routes } from '../lib/routes'
import { primaryButton, textLink } from '../lib/ui'
import type { AttemptResultListItem } from '../types/exam-review'
import { isResultEmbargo } from '../types/exam-review'
import type { UserPerformanceAnalytics } from '../types/performance'

export function HomePage() {
  const { user } = useAuth()
  const { displayName, loading: profileLoading } = useProfile()
  const [recentResults, setRecentResults] = useState<AttemptResultListItem[]>([])
  const [resultsLoading, setResultsLoading] = useState(true)
  const [resultsFailed, setResultsFailed] = useState(false)
  const [analytics, setAnalytics] = useState<UserPerformanceAnalytics | null>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const userId = user?.id
  const { ref: fillRef, height: fillHeight } = useFillViewport()

  useEffect(() => {
    if (!userId) return
    let cancelled = false

    fetchRecentAttemptResults(userId, 4)
      .then((items) => {
        if (cancelled) return
        setRecentResults(items)
        setResultsFailed(false)
      })
      .catch(() => {
        if (!cancelled) setResultsFailed(true)
      })
      .finally(() => {
        if (!cancelled) setResultsLoading(false)
      })

    getUserPerformanceAnalytics()
      .then((data) => {
        if (!cancelled) setAnalytics(data)
      })
      .catch(() => {
        if (!cancelled) setAnalytics(null)
      })
      .finally(() => {
        if (!cancelled) setAnalyticsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [userId, reloadKey])

  const retryResults = () => {
    setResultsLoading(true)
    setReloadKey((key) => key + 1)
  }

  return (
    <div>
      <h1 className="text-xl font-semibold text-gray-900 dark:text-slate-100">
        {profileLoading ? (
          <span className="inline-block h-6 w-48 animate-pulse rounded-md bg-gray-200 align-middle dark:bg-slate-800" />
        ) : (
          <>Merhaba, {displayName}</>
        )}
      </h1>

      <div
        ref={fillRef}
        style={fillHeight ? { height: fillHeight } : undefined}
        className="mt-6 grid gap-6 lg:grid-cols-3 lg:grid-rows-[auto_minmax(0,1fr)]"
      >
        <section className={`${panelClass} flex min-h-0 flex-col justify-center overflow-y-auto lg:col-span-2`}>
          {user && <UpcomingExamCountdown userId={user.id} fallback={<NoUpcomingExam />} />}
        </section>
        <StatsPanel analytics={analytics} loading={analyticsLoading} />

        <section className={`${panelClass} flex min-h-0 flex-col p-5 sm:p-6 lg:col-span-2`}>
          <PanelHeader title="Son denemeler" linkTo={routes.sonuclar} linkLabel="Tümü" />
          {resultsLoading ? (
            <PanelSkeleton rows={3} />
          ) : resultsFailed ? (
            <LoadError className="mt-4" message="Son denemeler yüklenemedi." onRetry={retryResults} />
          ) : recentResults.length === 0 ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-gray-500 dark:text-slate-400">Henüz sonuç yok.</p>
              <Link to={routes.denemeler} className={primaryButton}>
                Denemeler
              </Link>
            </div>
          ) : (
            <ul className="mt-2 min-h-0 flex-1 divide-y divide-gray-100 overflow-y-auto dark:divide-slate-800">
              {recentResults.map((result) => (
                <li key={result.id}>
                  <Link
                    to={routes.sonucDetay(result.id)}
                    state={fromHere()}
                    className="-mx-2 flex items-center gap-4 rounded-xl px-2 py-3 transition hover:bg-gray-50 dark:hover:bg-slate-800/50"
                  >
                    <ScoreRing result={result} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-gray-900 dark:text-slate-100">
                        {result.exam_title}
                      </p>
                      {isResultEmbargo(result) ? (
                        <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                          Sonuçlar {formatIstanbulDateTimeShort(result.results_publish_at)}
                        </p>
                      ) : (
                        <AnswerBar
                          correct={result.correct_count}
                          incorrect={result.incorrect_count}
                          blank={result.blank_count}
                        />
                      )}
                    </div>
                    <span aria-hidden className="text-gray-300 dark:text-slate-600">
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <SubjectsPanel analytics={analytics} loading={analyticsLoading} />
      </div>
    </div>
  )
}

function PanelHeader({
  title,
  linkTo,
  linkLabel,
}: {
  title: string
  linkTo?: string
  linkLabel?: string
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <h2 className="font-semibold text-gray-900 dark:text-slate-100">{title}</h2>
      {linkTo && linkLabel && (
        <Link to={linkTo} className={`text-sm ${textLink}`}>
          {linkLabel} →
        </Link>
      )}
    </div>
  )
}

function PanelSkeleton({ rows }: { rows: number }) {
  return (
    <div className="mt-4 space-y-3" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-lg bg-gray-100 dark:bg-slate-800" />
      ))}
    </div>
  )
}

function NoUpcomingExam() {
  return (
    <div className="flex h-full min-h-[12rem] flex-col items-center justify-center gap-4 px-4 py-8 text-center">
      <p className="text-sm text-gray-500 dark:text-slate-400">Yaklaşan canlı deneme yok.</p>
      <Link to={routes.denemeler} className={primaryButton}>
        Denemelere git
      </Link>
    </div>
  )
}

function StatsPanel({
  analytics,
  loading,
}: {
  analytics: UserPerformanceAnalytics | null
  loading: boolean
}) {
  const overview = analytics?.has_data ? analytics.overview : null
  // The server rounds the average to one decimal; when every exam is in the
  // recent list, average the exact scores so it matches "En iyi" (14,29 not 14,30).
  const recent = analytics?.recent_exams ?? []
  const average =
    overview && recent.length > 0 && recent.length === overview.completed_exams
      ? Math.round((recent.reduce((sum, e) => sum + e.correct_percent, 0) / recent.length) * 100) / 100
      : (overview?.average_correct_percent ?? 0)

  return (
    <section className={`${panelClass} flex min-h-0 flex-col p-5 sm:p-6`}>
      <PanelHeader title="Durumun" linkTo={routes.performans} linkLabel="Performans" />

      {loading ? (
        <PanelSkeleton rows={3} />
      ) : !overview ? (
        <p className="mt-4 text-sm text-gray-500 dark:text-slate-400">
          İlk denemenden sonra burada görünür.
        </p>
      ) : (
        <>
          <div className="my-5">
            <p className="text-sm text-gray-500 dark:text-slate-400">Ortalama puan</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums tracking-tight text-gray-900 dark:text-slate-100">
              {formatExamScore(average)}
            </p>
            <ThresholdBar value={average} />
          </div>

          <dl className="mt-auto grid grid-cols-2 gap-3 border-t border-gray-100 pt-5 dark:border-slate-800">
            <div>
              <dt className="text-xs text-gray-500 dark:text-slate-400">En iyi</dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums text-gray-900 dark:text-slate-100">
                {formatExamScore(overview.best_correct_percent)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500 dark:text-slate-400">Çözülen</dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums text-gray-900 dark:text-slate-100">
                {overview.completed_exams}
              </dd>
            </div>
          </dl>
        </>
      )}
    </section>
  )
}

function ThresholdBar({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, value))
  const passed = clamped >= HMGS_PASSING_SCORE
  return (
    <div className="mt-3">
      <div className="relative h-2 rounded-full bg-gray-100 dark:bg-slate-800">
        <div
          className={`h-full rounded-full ${passed ? 'bg-emerald-500' : 'bg-blue-600 dark:bg-blue-500'}`}
          style={{ width: `${clamped}%` }}
        />
        <span
          aria-hidden
          className="absolute -top-1 h-4 w-0.5 rounded bg-gray-400 dark:bg-slate-500"
          style={{ left: `${HMGS_PASSING_SCORE}%` }}
        />
      </div>
      <p className="mt-1.5 text-xs text-gray-500 dark:text-slate-400">
        Baraj {HMGS_PASSING_SCORE}
      </p>
    </div>
  )
}

function SubjectsPanel({
  analytics,
  loading,
}: {
  analytics: UserPerformanceAnalytics | null
  loading: boolean
}) {
  const subjects = (analytics?.subjects ?? [])
    .filter((s) => s.answered > 0)
    .sort((a, b) => a.correct_percent - b.correct_percent)
    .slice(0, 5)

  return (
    <section className={`${panelClass} flex min-h-0 flex-col p-5 sm:p-6`}>
      <PanelHeader
        title="Dersler"
        linkTo={`${routes.performans}?ekran=dersler`}
        linkLabel="Tümü"
      />
      {loading ? (
        <PanelSkeleton rows={4} />
      ) : subjects.length === 0 ? (
        <p className="mt-4 text-sm text-gray-500 dark:text-slate-400">Henüz veri yok.</p>
      ) : (
        <ul className="mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto">
          {subjects.map((subject) => {
            const pct = Math.round(subject.correct_percent)
            const bar =
              pct >= HMGS_PASSING_SCORE
                ? 'bg-emerald-500'
                : pct < 50
                  ? 'bg-red-400'
                  : 'bg-blue-600 dark:bg-blue-500'
            return (
              <li key={subject.subject_id}>
                <Link
                  to={`${routes.performans}?ekran=dersler&ders=${subject.subject_id}`}
                  className="group block"
                >
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate font-medium text-gray-800 group-hover:text-blue-700 dark:text-slate-200 dark:group-hover:text-blue-400">
                      {subject.subject_name}
                    </span>
                    <span className="shrink-0 tabular-nums text-gray-500 dark:text-slate-400">
                      %{pct}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-gray-100 dark:bg-slate-800">
                    <div className={`h-full rounded-full ${bar}`} style={{ width: `${pct}%` }} />
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
