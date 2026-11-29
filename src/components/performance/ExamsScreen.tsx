import { Link } from 'react-router-dom'
import { HMGS_PASSING_SCORE } from '../../lib/hmgs'
import { fromHere } from '../../lib/routes'
import { useFillViewport } from '../../hooks/useFillViewport'
import { formatIstanbulDateTimeShort } from '../../lib/istanbul-time'
import type { PendingExamPerformance, RecentExamPerformance } from '../../types/performance'
import { panelClass, statusMeta } from '../result/status-styles'
import { formatScore, scoreTone } from './tone'

type ExamsScreenProps = {
  exams: RecentExamPerformance[]
  pending: PendingExamPerformance[]
}

export function ExamsScreen({ exams, pending }: ExamsScreenProps) {
  const { ref, height } = useFillViewport()

  return (
    <div ref={ref} style={height ? { height } : undefined} className="flex flex-col">
      <section className={`${panelClass} flex min-h-0 flex-1 flex-col p-6 sm:p-7`}>
        <div className="hidden shrink-0 grid-cols-[minmax(0,1fr)_minmax(8rem,14rem)_5rem_9rem_1rem] gap-6 border-b border-gray-200 pb-2 text-xs font-medium text-gray-400 sm:grid dark:border-slate-800 dark:text-slate-500">
          <span>Deneme</span>
          <span>Puan</span>
          <span />
          <span className="text-right">D / Y / B</span>
          <span />
        </div>

        <ul className="min-h-0 flex-1 overflow-y-auto">
          {pending.map((exam) => (
            <li key={exam.attempt_id} className="border-b border-gray-100 dark:border-slate-800">
              <Link
                to={`/sonuclar/${exam.attempt_id}`}
                state={fromHere()}
                className="flex items-center justify-between gap-4 py-3.5"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-gray-900 dark:text-slate-100">
                    {exam.exam_title}
                  </span>
                  <span className="block text-xs text-gray-500 dark:text-slate-400">
                    Sonuç {formatIstanbulDateTimeShort(exam.results_publish_at)}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-600 dark:bg-slate-800 dark:text-slate-300">
                  Bekleniyor
                </span>
              </Link>
            </li>
          ))}

          {exams.map((exam) => (
            <li key={exam.attempt_id} className="border-b border-gray-100 last:border-0 dark:border-slate-800">
              <Link
                to={`/sonuclar/${exam.attempt_id}`}
                state={fromHere()}
                className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2 py-3.5 sm:grid-cols-[minmax(0,1fr)_minmax(8rem,14rem)_5rem_9rem_1rem]"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-gray-900 group-hover:underline group-hover:underline-offset-4 dark:text-slate-100">
                    {exam.exam_title}
                  </span>
                  <span className="block text-xs text-gray-500 dark:text-slate-400">
                    {exam.submitted_at ? new Date(exam.submitted_at).toLocaleDateString('tr-TR') : '—'}
                  </span>
                </span>

                <span className="relative order-last col-span-2 block h-1.5 rounded-full bg-gray-100 sm:order-none sm:col-span-1 dark:bg-slate-800">
                  <span
                    className="block h-full rounded-full bg-blue-600 dark:bg-blue-500"
                    style={{ width: `${Math.min(100, exam.correct_percent)}%` }}
                  />
                  <span
                    aria-hidden
                    className="absolute -top-1 h-3.5 w-0.5 -translate-x-1/2 rounded-full bg-gray-300 dark:bg-slate-600"
                    style={{ left: `${HMGS_PASSING_SCORE}%` }}
                  />
                </span>

                <span className={`text-right text-lg font-bold tabular-nums ${scoreTone(exam.correct_percent)}`}>
                  {formatScore(exam.correct_percent)}
                </span>

                <span className="hidden items-center justify-end gap-3 text-sm tabular-nums text-gray-500 sm:flex dark:text-slate-400">
                  {(['correct_count', 'incorrect_count', 'blank_count'] as const).map((key, i) => (
                    <span key={key} className="inline-flex items-center gap-1">
                      <span
                        aria-hidden
                        className={`h-1.5 w-1.5 rounded-full ${
                          statusMeta[(['correct', 'incorrect', 'blank'] as const)[i]].dot
                        }`}
                      />
                      {exam[key]}
                    </span>
                  ))}
                </span>

                <span
                  aria-hidden
                  className="hidden text-right text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-gray-900 sm:block dark:text-slate-600 dark:group-hover:text-slate-100"
                >
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
