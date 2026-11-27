import { Link } from 'react-router-dom'
import { formatExamScore } from '../../lib/exam-score'
import { HMGS_PASSING_SCORE } from '../../lib/hmgs'
import type { AttemptRankingResult } from '../../types/exam-ranking'
import { formatParticipantCount, formatTopPercent } from '../../types/exam-ranking'
import type {
  AttemptReviewSummary,
  ReviewQuestionStatus,
  SubjectPerformance,
} from '../../types/exam-review'
import { useFillViewport } from '../../hooks/useFillViewport'
import { panelClass, percentOf, statusMeta } from './status-styles'

function ScoreBlock({ score, totalQuestions }: { score: number; totalQuestions: number }) {
  const passed = score >= HMGS_PASSING_SCORE
  const gap = Math.round(Math.abs(HMGS_PASSING_SCORE - score) * 100) / 100
  const perQuestion = totalQuestions > 0 ? 100 / totalQuestions : 0
  const moreCorrect = perQuestion > 0 ? Math.ceil(gap / perQuestion - 1e-9) : 0
  const fill = Math.min(100, Math.max(0, score))

  return (
    <div>
      <p className="text-sm font-medium text-gray-500 dark:text-slate-400">Puanın</p>
      <p className="mt-1 flex items-baseline gap-2">
        <span className="text-6xl font-bold tabular-nums tracking-tight text-gray-900 sm:text-7xl [@media(max-height:780px)]:sm:text-6xl dark:text-slate-100">
          {formatExamScore(score)}
        </span>
        <span className="text-lg font-medium text-gray-400 dark:text-slate-500">/ 100</span>
      </p>

      {/* Score bar with the pass mark */}
      <div className="relative mt-5 pt-6 [@media(max-height:780px)]:mt-3">
        <span
          className="absolute top-0 -translate-x-1/2 text-[11px] font-semibold text-gray-500 dark:text-slate-400"
          style={{ left: `${HMGS_PASSING_SCORE}%` }}
        >
          Baraj {HMGS_PASSING_SCORE}
        </span>
        <div className="relative h-2 rounded-full bg-gray-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-blue-600 dark:bg-blue-500"
            style={{ width: `${fill}%` }}
          />
          <span
            aria-hidden
            className="absolute -top-1 h-4 w-0.5 -translate-x-1/2 rounded-full bg-gray-400 dark:bg-slate-500"
            style={{ left: `${HMGS_PASSING_SCORE}%` }}
          />
        </div>
      </div>

      <p className="mt-4 text-base text-gray-900 dark:text-slate-100">
        {passed ? (
          <>
            Barajı <span className="font-semibold">{formatExamScore(gap)} puan</span> farkla geçtin.
          </>
        ) : (
          <>
            Baraja <span className="font-semibold">{formatExamScore(gap)} puan</span> kaldı
            {moreCorrect > 0 && <> · yaklaşık {moreCorrect} doğru daha</>}.
          </>
        )}
      </p>
      <p className="mt-1 text-sm text-gray-500 [@media(max-height:780px)]:hidden dark:text-slate-400">
        Yanlışlar doğruları götürmez.
      </p>
    </div>
  )
}

function Counts({ attempt }: { attempt: AttemptReviewSummary }) {
  const total = attempt.total_questions
  const items: { status: ReviewQuestionStatus; value: number }[] = [
    { status: 'correct', value: attempt.correct_count },
    { status: 'incorrect', value: attempt.incorrect_count },
    { status: 'blank', value: attempt.blank_count },
  ]

  return (
    <dl className="grid grid-cols-3 divide-x divide-gray-200 dark:divide-slate-800">
      {items.map(({ status, value }) => (
        <div key={status} className="px-4 first:pl-0 last:pr-0 sm:px-6">
          <dt className="flex items-center gap-2 text-sm text-gray-500 dark:text-slate-400">
            <span className={`h-2 w-2 rounded-full ${statusMeta[status].dot}`} aria-hidden />
            {statusMeta[status].label}
          </dt>
          <dd className="mt-1 text-3xl font-bold tabular-nums text-gray-900 dark:text-slate-100">
            {value}
          </dd>
          <dd className="text-xs tabular-nums text-gray-400 dark:text-slate-500">
            %{percentOf(value, total)}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function formatPercentShort(value: number | null): string | null {
  const text = formatTopPercent(value)
  return text ? text.replace(/,0$/, '') : null
}

/**
 * Rank as a calm row in the same style as the counts above it: big number,
 * one line of meaning, and a quiet link. No inverted colours, so it is easy
 * on the eyes in both themes.
 */
function RankingCard({ ranking }: { ranking: AttemptRankingResult }) {
  const { rank, total_participants: total } = ranking
  const topPercent = formatPercentShort(ranking.top_percent)
  const behind = Math.max(0, total - rank)

  let headline: string
  if (total <= 1) headline = 'Şu an tek katılımcı sensin'
  else if (rank === 1) headline = 'Birincisin'
  else if (topPercent) headline = `İlk %${topPercent} içindesin`
  else headline = `${(rank - 1).toLocaleString('tr-TR')} kişi önünde`

  const detail =
    total > 1 && behind > 0 ? `${behind.toLocaleString('tr-TR')} kişiyi geride bıraktın` : null

  return (
    <Link
      to={`/denemeler/${ranking.exam_id}/siralama`}
      className="group -mx-3 flex shrink-0 items-center gap-5 rounded-xl px-3 py-3 transition hover:bg-gray-50 dark:hover:bg-slate-800/60"
    >
      <div className="shrink-0">
        <p className="text-sm text-gray-500 dark:text-slate-400">Türkiye geneli</p>
        <p className="mt-1 flex items-baseline gap-1.5 tabular-nums">
          <span className="text-3xl font-bold text-gray-900 dark:text-slate-100">
            {rank.toLocaleString('tr-TR')}.
          </span>
          <span className="text-sm text-gray-400 dark:text-slate-500">
            / {formatParticipantCount(total)} kişi
          </span>
        </p>
      </div>

      <div className="min-w-0 flex-1 border-l border-gray-200 pl-5 dark:border-slate-800">
        <p className="truncate text-base font-semibold text-gray-900 dark:text-slate-100">{headline}</p>
        {detail && <p className="truncate text-sm text-gray-500 dark:text-slate-400">{detail}</p>}
        {!ranking.is_best_attempt && (
          <p className="truncate text-xs text-gray-400 dark:text-slate-500">En iyi sonucuna göre</p>
        )}
      </div>

      <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-gray-500 transition group-hover:text-gray-900 dark:text-slate-400 dark:group-hover:text-slate-100">
        Sıralama
        <span aria-hidden className="transition group-hover:translate-x-0.5">→</span>
      </span>
    </Link>
  )
}

function SubjectList({
  subjects,
  onOpenSubject,
}: {
  subjects: SubjectPerformance[]
  onOpenSubject: (subjectId: string) => void
}) {
  // HMGS has ~15 subjects: two columns keep them all in view without scrolling.
  const twoColumns = subjects.length > 7

  return (
    <section
      className={`${panelClass} flex min-h-0 flex-col`}
      aria-labelledby="subjects-heading"
    >
      <div className="shrink-0 px-6 pt-6 sm:px-7 [@media(max-height:780px)]:pt-5">
        <div className="flex items-baseline justify-between gap-4 border-b border-gray-200 pb-3 dark:border-slate-800">
          <h2 id="subjects-heading" className="text-lg font-bold text-gray-900 dark:text-slate-100">
            Dersler
          </h2>
          <span className="text-xs text-gray-400 dark:text-slate-500">Tıkla, sorularını aç</span>
        </div>
      </div>

      {subjects.length === 0 ? (
        <p className="px-6 py-8 text-sm text-gray-500 sm:px-7 dark:text-slate-400">Ders bilgisi yok.</p>
      ) : (
        <ul
          className={`grid min-h-0 flex-1 content-start overflow-y-auto px-6 pb-4 sm:px-7 ${
            twoColumns ? 'sm:grid-cols-2 sm:gap-x-8' : ''
          }`}
        >
          {subjects.map((subject) => (
            <li key={subject.subject_id} className="border-b border-gray-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onOpenSubject(subject.subject_id)}
                title={`${subject.subject_name}: ${subject.correct} doğru · ${subject.incorrect} yanlış · ${subject.blank} boş`}
                className="group block w-full py-2.5 text-left [@media(max-height:780px)]:py-2"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm font-semibold text-gray-900 group-hover:underline group-hover:underline-offset-4 dark:text-slate-100">
                    {subject.subject_name}
                  </span>
                  <span className="shrink-0 text-sm tabular-nums">
                    <span className="mr-1.5 text-xs text-gray-400 dark:text-slate-500">
                      {subject.correct}/{subject.total}
                    </span>
                    <span className="font-bold text-gray-900 dark:text-slate-100">
                      %{subject.percent_correct}
                    </span>
                  </span>
                </span>
                <span className="mt-1.5 block h-1 rounded-full bg-gray-100 dark:bg-slate-800">
                  <span
                    className="block h-full rounded-full bg-blue-600 dark:bg-blue-500"
                    style={{ width: `${subject.percent_correct}%` }}
                  />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

type ResultSummaryProps = {
  attempt: AttemptReviewSummary
  score: number
  ranking: AttemptRankingResult | null
  subjects: SubjectPerformance[]
  onOpenQuestions: () => void
  onOpenSubject: (subjectId: string) => void
}

export function ResultSummary({
  attempt,
  score,
  ranking,
  subjects,
  onOpenQuestions,
  onOpenSubject,
}: ResultSummaryProps) {
  const { ref, height } = useFillViewport()

  return (
    <div
      ref={ref}
      style={height ? { height } : undefined}
      className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:grid-rows-[minmax(0,1fr)]"
    >
      <section className={`${panelClass} flex min-h-0 flex-col gap-6 overflow-y-auto p-6 sm:p-7 [@media(max-height:780px)]:gap-4 [@media(max-height:780px)]:py-5`}>
        <ScoreBlock score={score} totalQuestions={attempt.total_questions} />

        <div className="border-t border-gray-200 pt-5 dark:border-slate-800 [@media(max-height:780px)]:pt-4">
          <Counts attempt={attempt} />
        </div>

        {ranking && (
          <div className="border-t border-gray-200 pt-3 dark:border-slate-800">
            <RankingCard ranking={ranking} />
          </div>
        )}

        <button type="button" onClick={onOpenQuestions} className="mt-auto inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400">
          Soruları incele
          <span aria-hidden>→</span>
        </button>
      </section>

      <SubjectList subjects={subjects} onOpenSubject={onOpenSubject} />
    </div>
  )
}
