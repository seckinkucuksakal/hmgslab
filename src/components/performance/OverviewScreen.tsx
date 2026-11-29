import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { HMGS_PASSING_SCORE } from '../../lib/hmgs'
import { fromHere } from '../../lib/routes'
import { useFillViewport } from '../../hooks/useFillViewport'
import type { SubjectPerformanceStat, UserPerformanceAnalytics } from '../../types/performance'
import { panelClass } from '../result/status-styles'
import { PerformanceTrendChart } from './PerformanceTrendChart'
import { formatScore, scoreTone } from './tone'

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="px-4 first:pl-0 last:pr-0 sm:px-6">
      <dt className="text-sm text-gray-500 dark:text-slate-400">{label}</dt>
      <dd className="mt-1 whitespace-nowrap text-2xl font-bold tabular-nums text-gray-900 dark:text-slate-100">{children}</dd>
    </div>
  )
}

function SubjectMiniList({
  title,
  subjects,
  onOpenSubject,
}: {
  title: string
  subjects: SubjectPerformanceStat[]
  onOpenSubject: (id: string) => void
}) {
  return (
    <div className="min-w-0">
      <h3 className="text-sm font-medium text-gray-500 dark:text-slate-400">{title}</h3>
      {subjects.length === 0 ? (
        <p className="mt-2 text-sm text-gray-400 dark:text-slate-500">Yeterli veri yok</p>
      ) : (
        <ul className="mt-1">
          {subjects.map((s) => (
            <li key={s.subject_id}>
              <button
                type="button"
                onClick={() => onOpenSubject(s.subject_id)}
                className="group flex w-full items-baseline justify-between gap-3 border-b border-gray-100 py-2 text-left last:border-0 dark:border-slate-800"
              >
                <span className="truncate text-sm font-semibold text-gray-900 group-hover:underline group-hover:underline-offset-4 dark:text-slate-100">
                  {s.subject_name}
                </span>
                <span className={`shrink-0 text-sm font-bold tabular-nums ${scoreTone(s.correct_percent)}`}>
                  %{s.correct_percent}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

type OverviewScreenProps = {
  analytics: UserPerformanceAnalytics
  subjects: SubjectPerformanceStat[]
  onOpenSubject: (id: string) => void
  onOpenExams: () => void
}

export function OverviewScreen({ analytics, subjects, onOpenSubject, onOpenExams }: OverviewScreenProps) {
  const { ref, height } = useFillViewport()
  const overview = analytics.overview
  if (!overview) return null

  const average = overview.average_correct_percent
  const gap = Math.abs(HMGS_PASSING_SCORE - average)
  const passed = average >= HMGS_PASSING_SCORE
  const recent = overview.recent_avg_percent
  const previous = overview.previous_avg_percent
  const delta = recent !== null && previous !== null ? recent - previous : null

  // Only subjects with enough answers count as strong or weak.
  const rated = subjects
    .filter((s) => s.answered >= analytics.subject_min_answered)
    .sort((a, b) => a.correct_percent - b.correct_percent)
  const weakest = rated.slice(0, 3)
  const strongest = rated.slice(Math.max(3, rated.length - 3)).reverse()

  return (
    <div
      ref={ref}
      style={height ? { height } : undefined}
      className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:grid-rows-[minmax(0,1fr)]"
    >
      <section className={`${panelClass} flex min-h-0 flex-col gap-6 overflow-y-auto p-6 sm:p-7 [@media(max-height:780px)]:gap-4`}>
        <div>
          <p className="text-sm font-medium text-gray-500 dark:text-slate-400">Ortalama puanın</p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="text-6xl font-bold tabular-nums tracking-tight text-gray-900 sm:text-7xl [@media(max-height:780px)]:sm:text-6xl dark:text-slate-100">
              {formatScore(average)}
            </span>
            <span className="text-lg font-medium text-gray-400 dark:text-slate-500">/ 100</span>
          </p>

          <div className="relative mt-5 pt-6">
            <span
              className="absolute top-0 -translate-x-1/2 text-[11px] font-semibold text-gray-500 dark:text-slate-400"
              style={{ left: `${HMGS_PASSING_SCORE}%` }}
            >
              Baraj {HMGS_PASSING_SCORE}
            </span>
            <div className="relative h-2 rounded-full bg-gray-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-blue-600 dark:bg-blue-500"
                style={{ width: `${Math.min(100, average)}%` }}
              />
              <span
                aria-hidden
                className="absolute -top-1 h-4 w-0.5 -translate-x-1/2 rounded-full bg-gray-400 dark:bg-slate-500"
                style={{ left: `${HMGS_PASSING_SCORE}%` }}
              />
            </div>
          </div>

          <p className="mt-4 text-base text-gray-900 dark:text-slate-100">
            Barajın{' '}
            <span className="font-semibold">{formatScore(gap)} puan</span>
            {passed ? ' üstündesin.' : ' altındasın.'}
          </p>
        </div>

        <dl className="grid grid-cols-3 divide-x divide-gray-200 border-t border-gray-200 pt-5 dark:divide-slate-800 dark:border-slate-800">
          <Stat label="Deneme">{overview.completed_exams}</Stat>
          <Stat label="En iyi">{formatScore(overview.best_correct_percent)}</Stat>
          <Stat label="Son 3">
            {recent !== null ? formatScore(recent) : '—'}
            {delta !== null && Math.abs(delta) >= 0.1 && (
              <span
                className={`ml-1 whitespace-nowrap text-xs font-semibold sm:ml-1.5 sm:text-sm ${
                  delta > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                }`}
              >
                {delta > 0 ? '▲' : '▼'}{formatScore(Math.abs(delta))}
              </span>
            )}
          </Stat>
        </dl>

        {analytics.recent_exams.length > 0 && (
          <div>
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-medium text-gray-500 dark:text-slate-400">Son denemeler</h3>
              <button
                type="button"
                onClick={onOpenExams}
                className="text-xs font-semibold text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-slate-100"
              >
                Tümü →
              </button>
            </div>
            <ul className="mt-1">
              {analytics.recent_exams.slice(0, 3).map((exam, i) => (
                <li key={exam.attempt_id} className={i === 2 ? '[@media(max-height:780px)]:hidden' : undefined}>
                  <Link
                    to={`/sonuclar/${exam.attempt_id}`}
                    state={fromHere()}
                    className="group flex items-baseline justify-between gap-3 border-b border-gray-100 py-2 last:border-0 dark:border-slate-800"
                  >
                    <span className="truncate text-sm font-semibold text-gray-900 group-hover:underline group-hover:underline-offset-4 dark:text-slate-100">
                      {exam.exam_title}
                    </span>
                    <span className={`shrink-0 text-sm font-bold tabular-nums ${scoreTone(exam.correct_percent)}`}>
                      {formatScore(exam.correct_percent)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        <Link
          to="/denemeler"
          className="mt-auto inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400"
        >
          Yeni deneme çöz
          <span aria-hidden>→</span>
        </Link>
      </section>

      <section className={`${panelClass} flex min-h-0 flex-col p-6 sm:p-7`}>
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100">Gidişat</h2>
          <span className="text-xs text-gray-400 dark:text-slate-500">
            Son {Math.min(12, analytics.recent_exams.length)} deneme
          </span>
        </div>
        <div className="mt-3 h-44 min-h-0 shrink lg:h-auto lg:flex-1">
          <PerformanceTrendChart exams={analytics.recent_exams} />
        </div>

        <div className="mt-5 grid shrink-0 grid-cols-2 gap-6 border-t border-gray-200 pt-4 dark:border-slate-800">
          <SubjectMiniList title="Odaklan" subjects={weakest} onOpenSubject={onOpenSubject} />
          <SubjectMiniList title="Güçlü" subjects={strongest} onOpenSubject={onOpenSubject} />
        </div>
      </section>
    </div>
  )
}
