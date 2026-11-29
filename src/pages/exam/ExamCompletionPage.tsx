import { primaryButton, secondaryButton } from '../../lib/ui'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useServerClock } from '../../hooks/useServerClock'
import { getCountdownParts } from '../../lib/istanbul-time'
import { PageLoading } from '../../components/PageLoading'
import { routes } from '../../lib/routes'
import { getAttemptReview, getReviewErrorMessage } from '../../lib/exam-review'
import type { AttemptReviewEmbargo } from '../../types/exam-review'

const POLL_MS = 15_000

export function ExamCompletionPage() {
  const { attemptId } = useParams<{ attemptId: string }>()
  const navigate = useNavigate()
  const { serverNow } = useServerClock()

  const [embargo, setEmbargo] = useState<AttemptReviewEmbargo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const publishAt = embargo?.results_publish_at
  // Server clock when available; the device clock keeps the countdown
  // running if the server time has not arrived yet.
  const [deviceNow, setDeviceNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setDeviceNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const now = serverNow ? serverNow.getTime() : deviceNow
  const countdownSeconds = publishAt
    ? Math.max(0, Math.floor((new Date(publishAt).getTime() - now) / 1000))
    : 0

  useEffect(() => {
    if (!attemptId) return

    const load = async () => {
      try {
        const data = await getAttemptReview(attemptId)
        if ('embargo' in data && data.embargo) {
          setEmbargo(data)
          return
        }
        navigate(`/sonuclar/${attemptId}`, { replace: true })
      } catch (err) {
        setError(getReviewErrorMessage(err))
      } finally {
        setLoading(false)
      }
    }

    void load()

    const interval = window.setInterval(() => {
      getAttemptReview(attemptId)
        .then((data) => {
          if ('embargo' in data && data.embargo) {
            setEmbargo(data)
            return
          }
          navigate(`/sonuclar/${attemptId}`, { replace: true })
        })
        .catch(() => {})
    }, POLL_MS)

    return () => window.clearInterval(interval)
  }, [attemptId, navigate])

  if (loading) return <PageLoading fullScreen label="Yükleniyor…" />

  if (error || !embargo) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 dark:bg-slate-950">
        <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-red-700 dark:text-red-300">{error ?? 'Bilgi bulunamadı.'}</p>
          <Link to={routes.denemeler} className={`mt-6 ${secondaryButton}`}>
            Denemelere dön
          </Link>
        </div>
      </div>
    )
  }

  const expired = embargo.status === 'expired'
  const parts = getCountdownParts(countdownSeconds)
  const units =
    parts.days > 0
      ? [
          { label: 'gün', value: parts.days },
          { label: 'saat', value: parts.hours },
          { label: 'dakika', value: parts.minutes },
        ]
      : [
          { label: 'saat', value: parts.hours },
          { label: 'dakika', value: parts.minutes },
          { label: 'saniye', value: parts.seconds },
        ]

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col items-center px-8 pb-8 pt-10 text-center">
          <svg viewBox="0 0 80 80" className="payment-pop h-16 w-16" aria-hidden>
            <circle cx="40" cy="40" r="38" className="fill-emerald-500" />
            <path
              d="M24 41.5 35 52 57 29"
              fill="none"
              stroke="white"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="payment-check"
            />
          </svg>

          <h1 className="payment-fade-up mt-5 text-xl font-semibold text-gray-900 dark:text-slate-100">
            {expired ? 'Süre doldu, cevapların kaydedildi' : 'Sınavın teslim edildi'}
          </h1>
          <p className="payment-fade-up payment-delay-1 mt-1 text-sm text-gray-500 dark:text-slate-400">
            {embargo.exam_title}
          </p>

          <dl className="payment-fade-up payment-delay-2 mt-6 w-full divide-y divide-gray-100 rounded-xl border border-gray-200 text-sm dark:divide-slate-800 dark:border-slate-800">
            {embargo.submitted_at && (
              <div className="flex justify-between gap-4 px-4 py-2.5">
                <dt className="text-gray-500 dark:text-slate-400">Teslim</dt>
                <dd className="font-medium tabular-nums text-gray-900 dark:text-slate-100">
                  {formatDayTime(embargo.submitted_at)}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-4 px-4 py-2.5">
              <dt className="text-gray-500 dark:text-slate-400">Sonuçlar</dt>
              <dd className="font-medium tabular-nums text-gray-900 dark:text-slate-100">
                {formatDayTime(embargo.results_publish_at)}
              </dd>
            </div>
          </dl>

          <div className="payment-fade-up payment-delay-2 mt-6 w-full">
            {countdownSeconds > 0 ? (
              <>
                <p className="text-xs font-medium text-gray-500 dark:text-slate-400">Sonuçların açıklanmasına</p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {units.map((unit) => (
                    <div key={unit.label} className="rounded-xl bg-gray-50 py-3 dark:bg-slate-800/60">
                      <p className="text-2xl font-semibold tabular-nums tracking-tight text-gray-900 dark:text-slate-100">
                        {String(unit.value).padStart(2, '0')}
                      </p>
                      <p className="mt-0.5 text-[11px] text-gray-500 dark:text-slate-400">{unit.label}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs text-gray-400 dark:text-slate-500">
                  Sonuçlar açıklanınca bu sayfa kendiliğinden sonuç ekranına geçer.
                </p>
              </>
            ) : (
              <p className="rounded-xl bg-blue-50 px-4 py-3 text-sm font-medium text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
                Sonuçlar açıklanıyor…
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-gray-100 bg-gray-50 px-8 py-4 sm:flex-row-reverse dark:border-slate-800 dark:bg-slate-950/40">
          <Link to={routes.home} className={`${primaryButton} sm:flex-1`}>
            Ana sayfaya dön
          </Link>
          <Link to={routes.denemeler} className={`${secondaryButton} sm:flex-1`}>
            Denemeler
          </Link>
        </div>
      </div>
    </div>
  )
}

const dayTimeFormatter = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
})

/** "29 Kasım 20:00" */
function formatDayTime(iso: string): string {
  return dayTimeFormatter.format(new Date(iso))
}
