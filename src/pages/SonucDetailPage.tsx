import { useEffect, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { backLink, primaryButton } from '../lib/ui'
import { getAttemptReview, getReviewErrorMessage } from '../lib/exam-review'
import { getAttemptRanking } from '../lib/exam-ranking'
import { useServerClock } from '../hooks/useServerClock'
import { computeExamScore } from '../lib/exam-score'
import { formatCountdown, formatIstanbulDateTimeShort } from '../lib/istanbul-time'
import type { AttemptRankingResult } from '../types/exam-ranking'
import type { AttemptReviewEmbargo, AttemptReviewFull } from '../types/exam-review'
import { isReviewEmbargo } from '../types/exam-review'
import { PageLoading } from '../components/PageLoading'
import { ResultSummary } from '../components/result/ResultSummary'
import { QuestionReview } from '../components/result/QuestionReview'
import { panelClass } from '../components/result/status-styles'
import { backLabel, routes } from '../lib/routes'

type Screen = 'ozet' | 'sorular'

const screens: { key: Screen; label: string }[] = [
  { key: 'ozet', label: 'Özet' },
  { key: 'sorular', label: 'Sorular' },
]

/** While results are under embargo, check often so they appear on time. */
const EMBARGO_POLL_MS = 15_000
/** Once published only the ranking can still change (others finishing). */
const RANKING_POLL_MS = 60_000

function EmbargoView({ embargo }: { embargo: AttemptReviewEmbargo }) {
  const { serverNow } = useServerClock()
  const seconds = serverNow
    ? Math.max(
        0,
        Math.floor((new Date(embargo.results_publish_at).getTime() - serverNow.getTime()) / 1000),
      )
    : 0

  return (
    <div className={`${panelClass} mt-6 text-center`}>
      <p className="text-lg font-semibold text-gray-900 dark:text-slate-100">
        Sınavın tamamlandı
      </p>
      <p className="mx-auto mt-2 max-w-md text-sm text-gray-600 dark:text-slate-400">
        Sonuçlar herkes için aynı anda açıklanır:{' '}
        <span className="font-semibold text-gray-900 dark:text-slate-100">
          {formatIstanbulDateTimeShort(embargo.results_publish_at)}
        </span>
      </p>
      {seconds > 0 && (
        <p className="mt-5 inline-block rounded-xl bg-gray-50 px-5 py-3 dark:bg-slate-800/60">
          <span className="block text-xs text-gray-500 dark:text-slate-400">Kalan süre</span>
          <span className="text-2xl font-semibold tabular-nums text-gray-900 dark:text-slate-100">
            {formatCountdown(seconds)}
          </span>
        </p>
      )}
      <p className="mt-4 text-xs text-gray-500 dark:text-slate-400">
        Bu sayfa açık kalırsa sonuçların kendiliğinden görünür.
      </p>
    </div>
  )
}

export function SonucDetailPage() {
  const { attemptId } = useParams<{ attemptId: string }>()
  const [review, setReview] = useState<AttemptReviewFull | null>(null)
  const [embargo, setEmbargo] = useState<AttemptReviewEmbargo | null>(null)
  const [ranking, setRanking] = useState<AttemptRankingResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  // Where the user came from; kept on first render because switching tabs
  // here replaces the history entry's state.
  const [backTo] = useState(() => {
    const from = (location.state as { from?: unknown } | null)?.from
    return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//')
      ? from
      : routes.sonuclar
  })
  const screen: Screen = searchParams.get('ekran') === 'sorular' ? 'sorular' : 'ozet'
  const subjectId = searchParams.get('ders')

  const published = review !== null

  // Review: load once; keep polling only while the results are under embargo.
  useEffect(() => {
    if (!attemptId) return
    let cancelled = false
    let timer: number | undefined

    const load = () => {
      getAttemptReview(attemptId)
        .then((data) => {
          if (cancelled) return
          setError(null)
          if (isReviewEmbargo(data)) {
            setEmbargo(data)
            timer = window.setTimeout(load, EMBARGO_POLL_MS)
          } else {
            setReview(data)
            setEmbargo(null)
          }
        })
        .catch((err) => {
          if (!cancelled) setError(getReviewErrorMessage(err))
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }

    load()
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [attemptId, reloadKey])

  // Ranking: only meaningful once results are published.
  useEffect(() => {
    if (!attemptId || !published) return
    let cancelled = false

    const load = () => {
      getAttemptRanking(attemptId)
        .then((data) => {
          if (cancelled) return
          setRanking('embargo' in data && data.embargo ? null : (data as AttemptRankingResult))
        })
        .catch(() => {
          // Ranking is a bonus: keep the last value rather than showing an error.
        })
    }

    load()
    const interval = window.setInterval(load, RANKING_POLL_MS)
    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [attemptId, published])

  // Screens live in the URL so the browser back button returns to the summary.
  const openScreen = (next: Screen, nextSubject: string | null = subjectId) => {
    const params = new URLSearchParams()
    if (next === 'sorular') params.set('ekran', 'sorular')
    if (next === 'sorular' && nextSubject) params.set('ders', nextSubject)
    setSearchParams(params, { replace: next === screen })
    window.scrollTo({ top: 0 })
  }

  const back = (
    <Link to={backTo} className={backLink}>
      ← {backLabel(backTo)}
    </Link>
  )

  if (loading) {
    return <PageLoading label="Sonuç yükleniyor…" />
  }

  if (embargo) {
    return (
      <div>
        {back}
        <h1 className="mt-4 text-2xl font-semibold text-gray-900 dark:text-slate-100">
          {embargo.exam_title}
        </h1>
        <EmbargoView embargo={embargo} />
      </div>
    )
  }

  if (error || !review) {
    return (
      <div>
        {back}
        <div className={`${panelClass} mt-6 text-center`}>
          <p className="text-sm text-red-700 dark:text-red-300">{error ?? 'Sonuç bulunamadı.'}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true)
              setReloadKey((key) => key + 1)
            }}
            className={`mt-4 ${primaryButton}`}
          >
            Yeniden dene
          </button>
        </div>
      </div>
    )
  }

  const { attempt } = review
  const score = computeExamScore(attempt.correct_count, attempt.total_questions)
  const submittedAt = attempt.submitted_at
    ? new Date(attempt.submitted_at).toLocaleDateString('tr-TR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null

  return (
    <div>
      {/* One compact row so each screen below can use the whole window. */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          {back}
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold tracking-tight text-gray-900 dark:text-slate-100">
              {attempt.exam_title}
            </h1>
            <p className="truncate text-xs text-gray-500 dark:text-slate-400">
              {submittedAt}
              {attempt.status === 'expired' && ' · Süre dolunca otomatik teslim edildi'}
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Sonuç ekranı"
          className="grid w-full shrink-0 grid-cols-2 gap-1 rounded-full bg-gray-100 p-1 sm:inline-grid sm:w-auto dark:bg-slate-800"
        >
          {screens.map(({ key, label }) => {
            const active = screen === key
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => openScreen(key, null)}
                className={`rounded-full px-6 py-2 text-sm font-semibold transition ${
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
        {screen === 'ozet' ? (
          <ResultSummary
            attempt={attempt}
            score={score}
            ranking={ranking}
            subjects={review.subjects}
            onOpenQuestions={() => openScreen('sorular', null)}
            onOpenSubject={(id) => openScreen('sorular', id)}
          />
        ) : (
          <QuestionReview
            questions={review.questions}
            subjects={review.subjects}
            subjectId={subjectId}
            onSubjectChange={(id) => openScreen('sorular', id)}
            onFinish={() => openScreen('ozet', null)}
          />
        )}
      </div>
    </div>
  )
}
