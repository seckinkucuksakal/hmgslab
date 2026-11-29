import { backLink } from '../../lib/ui'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { EXAM_RULES } from '../../lib/exam-rules'
import { ExamHall } from '../../components/exam/ExamHall'
import { LobbyChat } from '../../components/exam/LobbyChat'
import { useExamLobby } from '../../hooks/useExamLobby'
import { useExamMode, useLeaveExamGuard } from '../../hooks/useExamMode'
import { useServerCountdown } from '../../hooks/useServerClock'
import { useFinalSeconds } from '../../hooks/useFinalSeconds'
import {
  formatCountdown,
  formatIstanbulDate,
  formatIstanbulDateTimeShort,
  formatIstanbulTime,
} from '../../lib/istanbul-time'
import {
  getExamLiveStatus,
  getLiveExamErrorMessage,
  startScheduledExamAttempt,
} from '../../lib/live-exam'
import type { ExamLiveStatus } from '../../types/live-exam'
import { routes } from '../../lib/routes'

const POLL_MS = 5_000

export function ExamLobbyPage() {
  const { examId } = useParams<{ examId: string }>()
  const navigate = useNavigate()

  const [status, setStatus] = useState<ExamLiveStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const autoStartRef = useRef(false)

  const lobbyOpen = Boolean(status?.can_enter_lobby && status.exam_mode === 'scheduled')
  const lobby = useExamLobby(examId, lobbyOpen)
  // Inside the hall the user is in exam mode: leaving through the header asks first.
  useExamMode(lobbyOpen && !lobby.notEnrolled)
  const leaveExam = useLeaveExamGuard()
  const [joinToast, setJoinToast] = useState<string | null>(null)

  useEffect(() => {
    if (!lobby.lastJoin) return
    setJoinToast(lobby.lastJoin.name)
    const timer = window.setTimeout(() => setJoinToast(null), 4000)
    return () => window.clearTimeout(timer)
  }, [lobby.lastJoin])

  const countdownSeconds = useServerCountdown(
    status?.seconds_until_start,
    status?.server_now ?? '',
  )

  const countdownLive =
    !starting &&
    (status?.exam_state === 'lobby_open' ||
      (status?.exam_state === 'upcoming' && !!status?.can_enter_lobby))
  const finalSeconds = useFinalSeconds(countdownSeconds, countdownLive)

  const refreshStatus = useCallback(async () => {
    if (!examId) return null

    const next = await getExamLiveStatus(examId)
    setStatus(next)
    return next
  }, [examId])

  useEffect(() => {
    if (!examId) return

    refreshStatus()
      .catch((err) => setError(getLiveExamErrorMessage(err)))
      .finally(() => setLoading(false))

    const interval = window.setInterval(() => {
      refreshStatus().catch(() => {})
    }, POLL_MS)

    return () => window.clearInterval(interval)
  }, [examId, refreshStatus])

  useEffect(() => {
    if (!examId || !status || autoStartRef.current) return

    const tryEnterExam = async () => {
      if (status.user_has_finalized_attempt && status.user_attempt_id) {
        navigate(`/sinav/${status.user_attempt_id}/tamamlandi`, { replace: true })
        return
      }

      if (status.user_attempt_id && status.user_attempt_status === 'in_progress') {
        autoStartRef.current = true
        navigate(`/sinav/${status.user_attempt_id}`, { replace: true })
        return
      }

      if (!status.can_start_exam) return

      autoStartRef.current = true
      setStarting(true)
      setError(null)

      try {
        const attemptId = await startScheduledExamAttempt(examId)
        navigate(`/sinav/${attemptId}`, { replace: true })
      } catch (err) {
        autoStartRef.current = false
        setStarting(false)
        setError(getLiveExamErrorMessage(err))
      }
    }

    void tryEnterExam()
  }, [examId, navigate, status])

  if (loading) {
    return <p className="text-sm text-gray-500">Lobi yükleniyor…</p>
  }

  if (error && !status) {
    return (
      <div>
        <p className="text-sm text-red-700">{error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 mr-4 rounded-md bg-blue-600 dark:bg-blue-500 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 dark:hover:bg-blue-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          Yeniden dene
        </button>
        <Link
          to="/denemeler"
          className={`mt-4 ${backLink}`}
        >
          Denemelere dön
        </Link>
      </div>
    )
  }

  if (!status) {
    return (
      <p className="text-sm text-gray-600">Sınav bilgisi bulunamadı.</p>
    )
  }

  if (status.exam_mode === 'practice') {
    return <NavigateToDenemeler />
  }

  if (!status.can_enter_lobby) {
    return (
      <div className="mx-auto max-w-lg">
        <Link
          to="/denemeler"
          className={backLink}
        >
          ← Denemeler
        </Link>
        <h1 className="mt-4 text-xl font-semibold text-gray-900">
          {status.exam_title}
        </h1>
        <p className="mt-6 text-sm text-gray-700">
          Sınav giriş alanı henüz açılmadı.
        </p>
        {status.scheduled_start_at && (
          <p className="mt-2 text-sm text-gray-600">
            Sınav başlangıcı:{' '}
            <span className="font-medium text-gray-900">
              {formatIstanbulDateTimeShort(status.scheduled_start_at)}
            </span>
          </p>
        )}
      </div>
    )
  }

  const showCountdown =
    status.exam_state === 'lobby_open' ||
    (status.exam_state === 'upcoming' && status.can_enter_lobby)

  if (lobby.notEnrolled) {
    return (
      <div className="mx-auto max-w-lg text-center">
        <h1 className="text-xl font-semibold text-gray-900 dark:text-slate-100">
          {status.exam_title}
        </h1>
        <p className="mt-4 text-sm text-gray-600 dark:text-slate-400">
          Sınav salonuna girmek için önce bu sınava kaydolmalısın.
        </p>
        <Link
          to={routes.denemeler}
          className="mt-6 inline-flex rounded-md bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400"
        >
          Denemelere git ve kaydol
        </Link>
      </div>
    )
  }

  const hm = (iso?: string | null) => (iso ? formatIstanbulTime(iso).slice(0, 5) : '—')
  const facts: { label: string; value: string }[] = [
    { label: 'Başlangıç', value: hm(status.scheduled_start_at) },
    { label: 'Son giriş', value: hm(status.late_entry_until) },
    { label: 'Bitiş', value: hm(status.scheduled_end_at) },
    { label: 'Sonuçlar', value: hm(status.results_publish_at) },
  ]

  const headline = (
    <div>
      <p className="text-xs font-medium uppercase tracking-[0.16em] text-gray-500 dark:text-slate-400">
        {starting
          ? 'Sınav açılıyor'
          : showCountdown
            ? 'Başlamasına'
            : status.can_start_exam
              ? 'Sınav başlıyor'
              : 'Giriş kapandı'}
      </p>
      <p
        className={`mt-1 text-5xl font-semibold tabular-nums tracking-tight sm:text-6xl ${
          finalSeconds ? 'text-red-600 dark:text-red-400' : ''
        }`}
      >
        {showCountdown && !starting ? formatCountdown(countdownSeconds) : '00:00'}
      </p>
      <p className="mt-2 text-sm text-gray-500 dark:text-slate-400">
        {status.duration_minutes} dakika
      </p>
    </div>
  )

  const footer = (
    <dl className="grid grid-cols-2 sm:grid-cols-4">
      {facts.map((fact, i) => (
        <div
          key={fact.label}
          className={`px-6 py-4 sm:px-8 ${i > 0 ? 'sm:border-l' : ''} ${i % 2 === 1 ? 'border-l' : ''} border-gray-100 dark:border-slate-800`}
        >
          <dt className="text-[11px] uppercase tracking-[0.14em] text-gray-500 dark:text-slate-400">{fact.label}</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums">{fact.value}</dd>
        </div>
      ))}
    </dl>
  )

  return (
    <div className="flex flex-col gap-5 lg:h-[calc(100vh-8.5rem)]">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 items-center gap-4">
          <Link
            to={routes.denemeler}
            onClick={(event) => {
              event.preventDefault()
              void leaveExam(() => navigate(routes.denemeler))
            }}
            className={backLink}
          >
            ←
            <span className="sr-only">Denemeler</span>
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold text-gray-900 dark:text-slate-100">
              {status.exam_title}
            </h1>
            <p className="text-sm text-gray-500 dark:text-slate-400">
              {status.scheduled_start_at ? formatIstanbulDate(status.scheduled_start_at) : ''}
            </p>
          </div>
        </div>
        <details className="group relative">
          <summary className="cursor-pointer list-none rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800">
            Kurallar
          </summary>
          <ol className="absolute right-0 z-20 mt-2 w-80 list-decimal space-y-1.5 rounded-xl border border-gray-200 bg-white py-3 pl-8 pr-4 text-sm text-gray-600 shadow-lg marker:text-gray-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
            {EXAM_RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ol>
        </details>
      </header>

      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 lg:grid-cols-[1fr_22rem]">
        <div className="min-h-0">
          {lobby.state ? (
            <ExamHall
              me={lobby.state.me}
              participants={lobby.state.participants}
              online={lobby.online}
              seats={lobby.seats}
              enrolledCount={lobby.state.enrolled_count}
              headline={headline}
              footer={footer}
              notice={
                joinToast ? (
                  <p role="status" className="rounded-full bg-gray-900 px-3.5 py-1.5 text-xs text-white shadow-lg dark:bg-slate-100 dark:text-slate-900">
                    <span className="font-semibold">{joinToast}</span> salona girdi
                  </p>
                ) : null
              }
            />
          ) : (
            <div className="flex h-full min-h-[30rem] items-center justify-center rounded-2xl border border-gray-200 bg-white text-sm text-gray-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              Salon yükleniyor…
            </div>
          )}
        </div>

        {lobby.state && (
          <LobbyChat
            me={lobby.state.me}
            feed={lobby.feed}
            chatOpen={lobby.state.chat_open && showCountdown}
            connected={lobby.connected}
            onSend={lobby.send}
          />
        )}
      </div>
    </div>
  )
}

function NavigateToDenemeler() {
  const navigate = useNavigate()
  useEffect(() => {
    navigate('/denemeler', { replace: true })
  }, [navigate])
  return null
}
