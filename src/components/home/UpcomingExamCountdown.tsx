import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useServerCountdown } from '../../hooks/useServerClock'
import {
  fetchNextUpcomingExam,
  type UpcomingExamPreview,
} from '../../lib/live-exam'
import {
  CREDITS_CHANGED_EVENT,
  enrollInExam,
  getMyCredits,
  notifyCreditsChanged,
} from '../../lib/credits'
import { getExamErrorMessage } from '../../lib/exam-session'
import {
  formatIstanbulTime,
  getCountdownParts,
} from '../../lib/istanbul-time'
import { routes } from '../../lib/routes'
import { primaryButton } from '../../lib/ui'
import { formatTry } from '../../lib/credits'
import { ExamCheckoutDialog } from '../ExamCheckoutDialog'
import { useConfirm } from '../../hooks/useConfirm'
import { PageLoading } from '../PageLoading'
import { LoadError } from '../LoadError'

const POLL_MS = 30_000

function formatHm(date: Date): string {
  return new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

type UpcomingExamCountdownProps = {
  userId: string
  /** Shown when there is no upcoming exam. */
  fallback?: ReactNode
}

export function UpcomingExamCountdown({ userId, fallback = null }: UpcomingExamCountdownProps) {
  const [exam, setExam] = useState<UpcomingExamPreview | null>(null)
  const [balance, setBalance] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [enrolling, setEnrolling] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const closeCheckout = useCallback(() => setCheckoutOpen(false), [])
  const confirm = useConfirm()

  const [loadFailed, setLoadFailed] = useState(false)
  const inFlightRef = useRef(false)

  // Polls, tab focus and the countdown can all ask for a reload at once:
  // run one request at a time, and keep showing the last good data if a
  // background refresh fails instead of making the card disappear.
  const load = useCallback(async () => {
    if (inFlightRef.current) return
    inFlightRef.current = true
    try {
      const [next, credits] = await Promise.all([
        fetchNextUpcomingExam(userId),
        getMyCredits(),
      ])
      setExam(next)
      setBalance(credits.balance)
      setLoadFailed(false)
    } catch {
      setLoadFailed(true)
    } finally {
      inFlightRef.current = false
      setLoading(false)
    }
  }, [userId])

  const retry = () => {
    setLoading(true)
    void load()
  }

  useEffect(() => {
    void load()
    const interval = window.setInterval(() => {
      void load()
    }, POLL_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load()
    }
    const onChanged = () => void load()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener(CREDITS_CHANGED_EVENT, onChanged)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener(CREDITS_CHANGED_EVENT, onChanged)
    }
  }, [load])

  // Reload exactly when the lobby opens, not up to POLL_MS later.
  useEffect(() => {
    if (!exam || exam.liveState !== 'upcoming') return
    const msUntilLobby = new Date(exam.lobbyOpenAt).getTime() - new Date(exam.serverNow).getTime()
    if (msUntilLobby <= 0 || msUntilLobby > POLL_MS) return
    const timer = window.setTimeout(() => void load(), msUntilLobby + 500)
    return () => window.clearTimeout(timer)
  }, [exam, load])

  const handleEnroll = async () => {
    if (!exam) return
    const confirmed = await confirm({
      title: 'Ücretsiz katıl',
      message: (
        <>
          <span className="font-medium text-gray-900 dark:text-slate-100">{exam.title}</span>
          {' için ücretsiz deneme hakkını kullanacaksın. Sınav başladıktan sonra 10 dakika içinde girmezsen hakkın yanar.'}
        </>
      ),
      confirmLabel: 'Katıl',
    })
    if (!confirmed) return

    setEnrolling(true)
    setError(null)
    try {
      await enrollInExam(exam.examId)
      notifyCreditsChanged()
      await load()
    } catch (err) {
      setError(getExamErrorMessage(err))
    } finally {
      setEnrolling(false)
    }
  }

  const countdownSeconds = useServerCountdown(
    exam?.secondsUntilStart,
    exam ? `${exam.examId}-${exam.serverNow}` : '',
  )

  // Refresh once when the countdown reaches zero. Once the exam has started
  // the server keeps reporting 0 seconds, so reloading on every zero would
  // loop request after request.
  const zeroReloadKeyRef = useRef<string | null>(null)
  useEffect(() => {
    if (!exam || countdownSeconds !== 0) return
    if (exam.liveState === 'in_progress_entry_open') return
    if (zeroReloadKeyRef.current === exam.examId) return
    zeroReloadKeyRef.current = exam.examId
    void load()
  }, [countdownSeconds, exam, load])

  if (loading) {
    return (
      <div className="flex h-full min-h-[12rem] items-center justify-center">
        <PageLoading />
      </div>
    )
  }

  if (!exam) {
    return loadFailed ? (
      <div className="flex justify-center py-8">
        <LoadError message="Yaklaşan deneme bilgisi yüklenemedi." onRetry={retry} />
      </div>
    ) : (
      <>{fallback}</>
    )
  }

  const started = exam.liveState === 'in_progress_entry_open'
  const lobbyPath = routes.denemeLobi(exam.examId)
  const buttonClass = `mt-5 ${primaryButton} px-5 py-2.5`

  const renderAction = () => {
    if (exam.inProgressAttemptId) {
      return (
        <Link to={routes.sinav(exam.inProgressAttemptId)} className={buttonClass}>
          Sınava dön
        </Link>
      )
    }

    if (exam.isEnrolled) {
      if (started && exam.canEnterExam) {
        return (
          <Link to={lobbyPath} className={buttonClass}>
            Sınava gir
          </Link>
        )
      }
      if (exam.canEnterLobby) {
        return (
          <Link to={lobbyPath} className={buttonClass}>
            Giriş alanına git
          </Link>
        )
      }
      return (
        <p className="mt-6 text-sm font-medium text-green-700 dark:text-green-400">
          Kaydın tamam · giriş alanı {formatIstanbulTime(exam.lobbyOpenAt)}'de açılır
        </p>
      )
    }

    if (!exam.canEnroll) return null

    if (balance !== null && balance < 1) {
      return (
        <button type="button" onClick={() => setCheckoutOpen(true)} className={buttonClass}>
          Satın al · {formatTry(exam.priceKurus)}
        </button>
      )
    }

    return (
      <button
        type="button"
        disabled={enrolling || balance === null}
        onClick={() => void handleEnroll()}
        className={buttonClass}
      >
        {enrolling ? 'Kaydediliyor…' : 'Ücretsiz katıl'}
      </button>
    )
  }

  const parts = getCountdownParts(countdownSeconds)
  const units: { label: string; value: number }[] =
    parts.days > 0
      ? [
          { label: 'gün', value: parts.days },
          { label: 'sa', value: parts.hours },
          { label: 'dk', value: parts.minutes },
          { label: 'sn', value: parts.seconds },
        ]
      : [
          { label: 'sa', value: parts.hours },
          { label: 'dk', value: parts.minutes },
          { label: 'sn', value: parts.seconds },
        ]

  const startAt = new Date(exam.scheduledStartAt)
  const stub = {
    month: new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', month: 'long' }).format(startAt),
    day: new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric' }).format(startAt),
    weekday: new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', weekday: 'short' }).format(startAt),
    time: formatHm(startAt),
  }

  return (
    <section className="flex h-full">
      <div className="flex w-28 shrink-0 flex-col items-center justify-center border-r border-dashed border-gray-300 px-3 py-6 text-center sm:w-36 dark:border-slate-700">
        <span className="text-xs font-semibold uppercase tracking-widest text-blue-700 dark:text-blue-400">
          {stub.month}
        </span>
        <span className="mt-1 text-5xl font-semibold leading-none tabular-nums text-gray-900 dark:text-slate-100">
          {stub.day}
        </span>
        <span className="mt-2 text-sm text-gray-500 dark:text-slate-400">
          {stub.weekday} {stub.time}
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-center gap-5 p-6 sm:px-8">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight text-gray-900 dark:text-slate-100">
            {exam.title}
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">
            {exam.questionCount} soru · {exam.durationMinutes} dk · Giriş alanı{' '}
            {formatHm(new Date(exam.lobbyOpenAt))}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          {started ? (
            <p className="text-sm text-gray-600 dark:text-slate-400">Sınav başladı · geç giriş kısa bir süre daha açık.</p>
          ) : (
            <p className="flex items-baseline gap-3 tabular-nums">
              {units.map((unit) => (
                <span key={unit.label} className="inline-flex items-baseline gap-1">
                  <span className="text-2xl font-semibold text-gray-900 dark:text-slate-100">
                    {String(unit.value).padStart(2, '0')}
                  </span>
                  <span className="text-sm text-gray-500 dark:text-slate-400">{unit.label}</span>
                </span>
              ))}
            </p>
          )}
          <div className="[&>*]:mt-0">{renderAction()}</div>
        </div>

        {error && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </p>
        )}
      </div>

      {checkoutOpen && (
        <ExamCheckoutDialog
          examId={exam.examId}
          title={exam.title}
          scheduledStartAt={exam.scheduledStartAt}
          questionCount={exam.questionCount}
          durationMinutes={exam.durationMinutes}
          priceKurus={exam.priceKurus}
          onClose={closeCheckout}
          onPaid={() => void load()}
        />
      )}
    </section>
  )
}
