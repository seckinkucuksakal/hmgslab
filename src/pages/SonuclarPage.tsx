import { primaryButton } from '../lib/ui'
import { fromHere, routes } from '../lib/routes'
import { HMGS_PASSING_SCORE } from '../lib/hmgs'
import { PageLoading } from '../components/PageLoading'
import { AnswerBar, ScoreRing } from '../components/result/ResultVisuals'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import {
  fetchAttemptResultsPage,
  getReviewErrorMessage,
  type ResultsCursor,
} from '../lib/exam-review'
import { formatIstanbulDateTimeShort } from '../lib/istanbul-time'
import { formatExamScore } from '../lib/exam-score'
import type {
  AttemptResultListItem,
  AttemptResultListItemPublished,
} from '../types/exam-review'
import { isResultEmbargo } from '../types/exam-review'

export function SonuclarPage() {
  const { user } = useAuth()
  const [results, setResults] = useState<AttemptResultListItem[]>([])
  const [cursor, setCursor] = useState<ResultsCursor | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requestRef = useRef(0)

  // Initial page and "load more" share one path; a superseded response
  // (older request id) never overwrites newer state.
  const load = useCallback(async (from: ResultsCursor | null) => {
    const requestId = ++requestRef.current

    try {
      const page = await fetchAttemptResultsPage(from)
      if (requestId !== requestRef.current) return
      setError(null)
      setResults((current) => {
        if (!from) return page.items
        const seen = new Set(current.map((item) => item.id))
        return [...current, ...page.items.filter((item) => !seen.has(item.id))]
      })
      setCursor(page.next_cursor)
    } catch (err) {
      if (requestId !== requestRef.current) return
      setError(getReviewErrorMessage(err))
    } finally {
      if (requestId === requestRef.current) {
        setLoading(false)
        setLoadingMore(false)
      }
    }
  }, [])

  useEffect(() => {
    if (!user) return
    let cancelled = false
    fetchAttemptResultsPage(null)
      .then((page) => {
        if (cancelled || requestRef.current > 0) return
        setResults(page.items)
        setCursor(page.next_cursor)
      })
      .catch((err) => {
        if (cancelled || requestRef.current > 0) return
        setError(getReviewErrorMessage(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [user])

  const retry = (from: ResultsCursor | null) => {
    setError(null)
    if (from) setLoadingMore(true)
    else setLoading(true)
    void load(from)
  }

  const published = results.filter(
    (r): r is AttemptResultListItemPublished => !isResultEmbargo(r),
  )
  const bestScore = published.length
    ? Math.max(...published.map((r) => r.completion_percent))
    : null
  const lastScore = published[0]?.completion_percent ?? null

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-slate-100">
        Sonuçlar
      </h1>
      <p className="mt-2 max-w-lg text-sm text-gray-600 dark:text-slate-400">
        Tamamladığın denemelerin puanları ve cevapları.
      </p>

      {error && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => retry(results.length > 0 ? cursor : null)}
            className="font-semibold underline"
          >
            Yeniden dene
          </button>
        </div>
      )}

      {loading ? (
        <PageLoading label="Sonuçlar yükleniyor…" />
      ) : results.length === 0 && !error ? (
        <EmptyState />
      ) : (
        <>
          {published.length > 0 && (
            <dl className="mt-6 grid grid-cols-3 gap-3">
              <SummaryTile label="Deneme" value={String(results.length)} />
              <SummaryTile
                label="En iyi puan"
                value={bestScore === null ? '—' : formatExamScore(bestScore)}
                accent
              />
              <SummaryTile
                label="Son puan"
                value={lastScore === null ? '—' : formatExamScore(lastScore)}
              />
            </dl>
          )}

          <ul className="mt-6 space-y-3">
            {results.map((result) => (
              <li key={result.id}>
                <ResultCard result={result} />
              </li>
            ))}
          </ul>
        </>
      )}

      {!loading && cursor && (
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => retry(cursor)}
            className={primaryButton}
          >
            {loadingMore ? 'Yükleniyor…' : 'Daha eski sonuçları göster'}
          </button>
        </div>
      )}
    </div>
  )
}

function SummaryTile({
  label,
  value,
  accent = false,
}: {
  label: string
  value: string
  accent?: boolean
}) {
  return (
    <div
      className={`rounded-2xl border px-4 py-3 ${
        accent
          ? 'border-blue-100 bg-blue-50 dark:border-blue-900 dark:bg-blue-950'
          : 'border-gray-200 bg-white dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      <dt
        className={`text-xs font-medium ${
          accent ? 'text-blue-700 dark:text-blue-300' : 'text-gray-500 dark:text-slate-400'
        }`}
      >
        {label}
      </dt>
      <dd
        className={`mt-1 text-2xl font-semibold tabular-nums tracking-tight ${
          accent ? 'text-blue-700 dark:text-blue-300' : 'text-gray-900 dark:text-slate-100'
        }`}
      >
        {value}
      </dd>
    </div>
  )
}

function formatSubmittedDate(value: string | null): string {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function ResultCard({ result }: { result: AttemptResultListItem }) {
  const embargo = isResultEmbargo(result)
  const passed = !embargo && result.completion_percent >= HMGS_PASSING_SCORE

  return (
    <Link
      to={routes.sonucDetay(result.id)}
      state={fromHere()}
      className="group flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:gap-5 sm:p-5 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-900"
    >
      <ScoreRing result={result} />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="truncate text-base font-semibold text-gray-900 dark:text-slate-100">
            {result.exam_title}
          </h2>
          {passed && (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              Barajı geçtin
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-gray-500 dark:text-slate-400">
          {formatSubmittedDate(result.submitted_at)} · {result.total_questions} soru
        </p>

        {embargo ? (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            Sonuçlar {formatIstanbulDateTimeShort(result.results_publish_at)} tarihinde açıklanacak
          </p>
        ) : (
          <AnswerBar
            correct={result.correct_count}
            incorrect={result.incorrect_count}
            blank={result.blank_count}
          />
        )}
      </div>

      <span className="hidden shrink-0 items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition group-hover:bg-blue-700 sm:inline-flex dark:bg-blue-500 dark:group-hover:bg-blue-400">
        {embargo ? 'Detay' : 'İncele'}
        <span aria-hidden className="transition group-hover:translate-x-0.5">
          →
        </span>
      </span>
    </Link>
  )
}

function EmptyState() {
  return (
    <div className="mt-8 rounded-2xl border border-dashed border-blue-200 bg-blue-50/60 px-6 py-12 text-center dark:border-blue-900 dark:bg-blue-950/40">
      <h2 className=" text-base font-semibold text-gray-900 dark:text-slate-100">
        Henüz sonuç yok
      </h2>
      <p className="mx-auto mt-1 max-w-sm text-sm text-gray-600 dark:text-slate-400">
        Bir deneme çözdüğünde sonucu burada görünür.
      </p>
      <Link to={routes.denemeler} className={`mt-5 ${primaryButton}`}>
        Denemelere git
      </Link>
    </div>
  )
}
