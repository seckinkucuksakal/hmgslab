import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useExamModeActive } from '../hooks/useExamMode'
import {
  getMyResultReleases,
  markSeen,
  readSeen,
  RESULTS_RELEASED_EVENT,
  type ResultRelease,
  type ResultsReleasedDetail,
} from '../lib/result-releases'
import { routes } from '../lib/routes'

const POLL_MS = 30_000

/**
 * Site-wide: when results of a live exam I took come out, a card slides up in
 * the corner with a button to the result. Shown once per attempt; not while
 * I am in an exam lobby.
 */
export function ResultReleaseNotifier() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const location = useLocation()
  const inExam = useExamModeActive()

  const [items, setItems] = useState<ResultRelease[]>([])
  /** server time minus device time, ms */
  const [offset, setOffset] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [seenVersion, setSeenVersion] = useState(0)
  const announced = useRef<Set<string>>(new Set())
  // re-read on navigation too: opening a result marks it seen
  const seen = useMemo(
    () => (userId ? readSeen(userId) : new Set<string>()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userId, seenVersion, location.pathname],
  )

  const load = useCallback(async () => {
    const result = await getMyResultReleases().catch(() => null)
    if (!result) return
    setOffset(new Date(result.serverNow).getTime() - Date.now())
    setItems(result.items)
    setNow(Date.now())
  }, [])

  useEffect(() => {
    if (!userId) return
    void load()
    const timer = window.setInterval(() => void load(), POLL_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [userId, load])

  // Wake up exactly when the next result comes out.
  useEffect(() => {
    const serverNow = Date.now() + offset
    const next = items
      .map((item) => new Date(item.results_publish_at).getTime())
      .filter((at) => at > serverNow)
      .sort((a, b) => a - b)[0]
    if (next === undefined) return
    const timer = window.setTimeout(() => {
      setNow(Date.now())
      void load()
    }, Math.min(next - serverNow + 300, 2 ** 31 - 1))
    return () => window.clearTimeout(timer)
  }, [items, offset, now, load])

  const serverNow = now + offset
  const released = items.filter((item) => new Date(item.results_publish_at).getTime() <= serverNow)

  // Let open pages (Denemeler) refresh as soon as something comes out.
  useEffect(() => {
    for (const item of released) {
      if (announced.current.has(item.attempt_id)) continue
      announced.current.add(item.attempt_id)
      window.dispatchEvent(
        new CustomEvent<ResultsReleasedDetail>(RESULTS_RELEASED_EVENT, { detail: { examId: item.exam_id } }),
      )
    }
  }, [released])

  const dismiss = useCallback(
    (attemptId: string) => {
      if (!userId) return
      markSeen(userId, attemptId)
      setSeenVersion((v) => v + 1)
    },
    [userId],
  )

  // Already looking at a result: it counts as seen.
  const openResult = released.find((item) => location.pathname === routes.sonucDetay(item.attempt_id))
  useEffect(() => {
    if (openResult && userId) markSeen(userId, openResult.attempt_id)
  }, [openResult, userId])

  const pending = released.filter((item) => !seen.has(item.attempt_id) && item !== openResult)
  const current = pending[pending.length - 1]

  if (!current || inExam) return null

  return (
    <div
      key={current.attempt_id}
      role="status"
      aria-live="polite"
      className="release-toast fixed inset-x-4 bottom-4 z-50 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[380px]"
    >
      <div className="overflow-hidden rounded-2xl bg-gray-950 text-white shadow-2xl ring-1 ring-white/10">
        <div className="flex items-start gap-3 px-5 pb-4 pt-5">
          <span className="relative mt-1.5 flex h-2.5 w-2.5 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-white/60">Sonuçlar açıklandı</p>
            <p className="mt-1 truncate text-lg font-semibold">{current.exam_title}</p>
            <p className="mt-0.5 text-sm text-white/60">Puanın ve sıralaman hazır.</p>
          </div>
          <button
            type="button"
            onClick={() => dismiss(current.attempt_id)}
            className="-mr-1 -mt-1 rounded-full p-1.5 text-white/50 transition hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            aria-label="Bildirimi kapat"
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
              <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="flex items-center gap-2 px-5 pb-5">
          <Link
            to={routes.sonucDetay(current.attempt_id)}
            state={{ from: location.pathname + location.search }}
            onClick={() => dismiss(current.attempt_id)}
            className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Sonucu gör
          </Link>
          {pending.length > 1 && (
            <span className="text-xs text-white/50">+{pending.length - 1} sonuç daha</span>
          )}
        </div>
      </div>
    </div>
  )
}
