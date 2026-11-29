import type { ReactNode } from 'react'
import { initialOf, type SeatMap } from '../../lib/lobby'

type ExamHallProps = {
  me: string
  /** user id -> display name for everyone enrolled */
  participants: Record<string, string>
  /** user ids currently in the room */
  online: string[]
  /** Server-assigned seats (user id -> seat number), see claim_lobby_seat. */
  seats: SeatMap
  enrolledCount: number
  /** Countdown / status block shown at the top of the hall. */
  headline: ReactNode
  /** Fact strip under the seat map. */
  footer: ReactNode
  /** Transient notice (e.g. "X salona girdi"). */
  notice?: ReactNode
}

const SEATS_PER_SIDE = 4
const SEATS_PER_ROW = SEATS_PER_SIDE * 2
const MIN_ROWS = 3
const ROW_LETTERS = 'ABCDEFGHIJKLMNOPRSTUVYZ'

type Seat =
  | { kind: 'taken'; userId: string; name: string; isMe: boolean }
  | { kind: 'empty'; key: string }

function SeatCell({ seat, code }: { seat: Seat; code: string }) {
  if (seat.kind === 'empty') {
    return (
      <span
        aria-hidden
        className="h-8 w-8 rounded-md bg-gray-50 ring-1 ring-inset ring-gray-200/80 dark:bg-slate-800/40 dark:ring-slate-700/50 sm:h-10 sm:w-10 xl:h-12 xl:w-12"
      />
    )
  }

  const label = `${code} · ${seat.isMe ? 'Sen' : seat.name}`
  const style = seat.isMe
    ? 'bg-blue-600 text-white shadow-[0_0_0_3px_rgba(37,99,235,0.18)] dark:bg-blue-500'
    : 'bg-gray-800 text-white dark:bg-slate-200 dark:text-slate-900'

  return (
    <span
      title={label}
      aria-label={label}
      className={`relative flex h-8 w-8 items-center justify-center rounded-md text-xs font-semibold transition-colors duration-500 sm:h-10 sm:w-10 xl:h-12 xl:w-12 xl:text-sm ${style}`}
    >
      {initialOf(seat.name)}
      {!seat.isMe && (
        <span aria-hidden className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
      )}
    </span>
  )
}

/**
 * The exam hall as a top-down seat map. Seats come from the server: whoever
 * enters takes the first free seat and keeps it; leaving frees it. Only
 * people in the room are drawn, so a seat is either taken or empty.
 */
export function ExamHall({ me, participants, online, seats: seatMap, enrolledCount, headline, footer, notice }: ExamHallProps) {
  const onlineSet = new Set(online.filter((id) => id === me || id in participants))
  onlineSet.add(me)

  // seat number -> person, for people who are in the room right now
  const bySeat = new Map<number, Seat>()
  for (const [userId, seatNo] of Object.entries(seatMap)) {
    if (!onlineSet.has(userId)) continue
    bySeat.set(seatNo, {
      kind: 'taken',
      userId,
      name: participants[userId] || 'Katılımcı',
      isMe: userId === me,
    })
  }

  const highestSeat = Math.max(0, ...bySeat.keys())
  const seatCount = Math.max(
    MIN_ROWS * SEATS_PER_ROW,
    Math.ceil(Math.max(highestSeat, enrolledCount) / SEATS_PER_ROW) * SEATS_PER_ROW,
  )
  const seats: Seat[] = Array.from(
    { length: seatCount },
    (_, i) => bySeat.get(i + 1) ?? { kind: 'empty', key: `empty-${i + 1}` },
  )

  const rows: Seat[][] = []
  for (let i = 0; i < seats.length; i += SEATS_PER_ROW) rows.push(seats.slice(i, i + SEATS_PER_ROW))

  const presentCount = Math.max(1, bySeat.size)
  const myNo = seatMap[me]
  const mySeat = myNo
    ? `${ROW_LETTERS[Math.floor((myNo - 1) / SEATS_PER_ROW)] ?? '?'}${((myNo - 1) % SEATS_PER_ROW) + 1}`
    : null

  return (
    <section
      aria-label="Sınav salonu"
      className="relative flex h-full min-h-[30rem] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white text-gray-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
    >
      <div className="flex flex-wrap items-start justify-between gap-6 px-6 pt-6 sm:px-8 sm:pt-7">
        <div>{headline}</div>
        <div className="sm:text-right">
          <p className="flex items-center gap-2 sm:justify-end text-xs font-medium uppercase tracking-[0.16em] text-gray-500 dark:text-slate-400">
            <span className="relative flex h-1.5 w-1.5" aria-hidden>
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
            </span>
            Salonda
          </p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {presentCount} <span className="text-sm font-medium text-gray-500 dark:text-slate-400">kişi</span>
          </p>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-slate-400">
            {Math.max(enrolledCount, presentCount)} kayıtlı · {mySeat ? `Koltuğun ${mySeat}` : 'Koltuk ayrılıyor…'}
          </p>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-auto px-4 py-6">
        <div>
          <div className="mb-6 flex items-center gap-3 text-[10px] font-medium uppercase tracking-[0.25em] text-gray-400 dark:text-slate-500">
            <span className="h-px flex-1 bg-gray-200 dark:bg-slate-700" />
            Kürsü
            <span className="h-px flex-1 bg-gray-200 dark:bg-slate-700" />
          </div>

          <div className="space-y-2.5 xl:space-y-3">
            {rows.map((row, r) => {
              const letter = ROW_LETTERS[r] ?? '?'
              return (
                <div key={letter} className="flex items-center gap-1 sm:gap-2 xl:gap-2.5">
                  <span className="hidden w-4 text-center font-mono text-[10px] text-gray-400 dark:text-slate-500 sm:inline">{letter}</span>
                  {row.map((seat, i) => (
                    <div key={seat.kind === 'empty' ? seat.key : seat.userId} className="flex items-center">
                      {i === SEATS_PER_SIDE && <span aria-hidden className="w-3 sm:w-6 xl:w-8" />}
                      <SeatCell seat={seat} code={`${letter}${i + 1}`} />
                    </div>
                  ))}
                  <span className="hidden w-4 text-center font-mono text-[10px] text-gray-400 dark:text-slate-500 sm:inline">{letter}</span>
                </div>
              )
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[11px] text-gray-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-blue-600 dark:bg-blue-500" /> Sen
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-gray-800 dark:bg-slate-200" /> Salonda
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-gray-50 ring-1 ring-inset ring-gray-200 dark:bg-slate-800/40 dark:ring-slate-700" /> Boş
            </span>
          </div>
        </div>
      </div>

      {notice && (
        <div className="pointer-events-none absolute inset-x-0 bottom-24 flex justify-center">{notice}</div>
      )}

      <div className="border-t border-gray-100 dark:border-slate-800">{footer}</div>
    </section>
  )
}
