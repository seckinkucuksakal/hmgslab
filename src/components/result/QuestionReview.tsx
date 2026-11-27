import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFillViewport } from '../../hooks/useFillViewport'
import type {
  ReviewFilter,
  ReviewOption,
  ReviewQuestion,
  SubjectPerformance,
} from '../../types/exam-review'
import { inkButton, panelClass, statusMeta } from './status-styles'

const filters: { key: ReviewFilter; label: string }[] = [
  { key: 'all', label: 'Tümü' },
  { key: 'incorrect', label: 'Yanlış' },
  { key: 'blank', label: 'Boş' },
  { key: 'correct', label: 'Doğru' },
]

function OptionRow({
  option,
  isSelected,
  isCorrect,
}: {
  option: ReviewOption
  isSelected: boolean
  isCorrect: boolean
}) {
  const wrongPick = isSelected && !isCorrect

  // Neutral by default; only the two options that matter get a marker.
  let row = 'border-gray-200 dark:border-slate-800'
  let key = 'bg-gray-100 text-gray-700 dark:bg-slate-800 dark:text-slate-300'
  if (isCorrect) {
    row = 'border-emerald-600 dark:border-emerald-400'
    key = 'bg-emerald-600 text-white dark:bg-emerald-400 dark:text-black'
  } else if (wrongPick) {
    row = 'border-red-500 dark:border-red-400'
    key = 'bg-red-500 text-white dark:bg-red-400 dark:text-black'
  }

  const marker = isCorrect
    ? isSelected
      ? 'Cevabın · Doğru'
      : 'Doğru cevap'
    : wrongPick
      ? 'Cevabın'
      : null
  const markerClass = isCorrect ? statusMeta.correct.text : statusMeta.incorrect.text

  return (
    <li className={`flex items-center gap-3.5 rounded-xl border-[1.5px] px-3.5 py-2 [@media(max-height:780px)]:py-1.5 ${row}`}>
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${key}`}>
        {option.option_key}
      </span>
      <span className="min-w-0 flex-1 text-[15px] leading-relaxed [@media(max-height:780px)]:text-sm [@media(max-height:780px)]:leading-snug text-gray-900 dark:text-slate-100">
        {option.option_text}
        {marker && <span className={`mt-0.5 block text-xs font-semibold sm:hidden ${markerClass}`}>{marker}</span>}
      </span>
      {marker && (
        <span className={`hidden shrink-0 text-xs font-semibold sm:block ${markerClass}`}>{marker}</span>
      )}
    </li>
  )
}

function QuestionView({ question }: { question: ReviewQuestion }) {
  const meta = statusMeta[question.status]
  const selected = question.options.find((o) => o.id === question.selected_option_id)
  const correct = question.options.find((o) => o.id === question.correct_option_id)

  return (
    <article>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="font-semibold tabular-nums text-gray-900 dark:text-slate-100">
          Soru {question.sort_order}
        </span>
        {question.subject_name && (
          <span className="text-gray-500 dark:text-slate-400">{question.subject_name}</span>
        )}
        <span className="h-4 w-px bg-gray-200 dark:bg-slate-700" aria-hidden />
        <span className={`inline-flex items-center gap-1.5 font-semibold ${meta.text}`}>
          <span className={`h-2 w-2 rounded-full ${meta.dot}`} aria-hidden />
          {meta.label}
        </span>
        <span className="text-gray-500 dark:text-slate-400">
          Cevabın{' '}
          <span className="font-semibold text-gray-900 dark:text-slate-100">
            {selected ? selected.option_key : 'boş'}
          </span>
        </span>
        <span className="text-gray-500 dark:text-slate-400">
          Doğru{' '}
          <span className="font-semibold text-gray-900 dark:text-slate-100">
            {correct ? correct.option_key : '—'}
          </span>
        </span>
      </div>

      <p className="mt-3 whitespace-pre-line text-lg font-medium leading-snug [@media(max-height:780px)]:text-base text-gray-900 dark:text-slate-100">
        {question.question_text}
      </p>

      <ul className="mt-4 space-y-1.5">
        {question.options.map((option) => (
          <OptionRow
            key={option.id}
            option={option}
            isSelected={option.id === question.selected_option_id}
            isCorrect={option.id === question.correct_option_id}
          />
        ))}
      </ul>

      {question.explanation && (
        <div className="mt-3 rounded-xl bg-gray-50 px-4 py-3 dark:bg-slate-800/60">
          <p className="text-sm leading-relaxed text-gray-700 dark:text-slate-300">
            <span className="font-semibold text-gray-900 dark:text-slate-100">Açıklama · </span>
            <span className="whitespace-pre-line">{question.explanation}</span>
          </p>
        </div>
      )}
    </article>
  )
}

type QuestionReviewProps = {
  questions: ReviewQuestion[]
  subjects: SubjectPerformance[]
  subjectId: string | null
  onSubjectChange: (subjectId: string | null) => void
  /** Shown on the last question in place of "Sonraki". */
  onFinish: () => void
}

export function QuestionReview({
  questions,
  subjects,
  subjectId,
  onSubjectChange,
  onFinish,
}: QuestionReviewProps) {
  const [filter, setFilter] = useState<ReviewFilter>('all')
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [mapOpen, setMapOpen] = useState(false)
  const { ref: frameRef, height: frameHeight } = useFillViewport()
  const bodyRef = useRef<HTMLDivElement>(null)

  const inSubject = useMemo(
    () => (subjectId ? questions.filter((q) => q.subject_id === subjectId) : questions),
    [questions, subjectId],
  )

  const counts = useMemo(() => {
    const result: Record<ReviewFilter, number> = { all: inSubject.length, correct: 0, incorrect: 0, blank: 0 }
    for (const q of inSubject) result[q.status]++
    return result
  }, [inSubject])

  const visible = useMemo(
    () => (filter === 'all' ? inSubject : inSubject.filter((q) => q.status === filter)),
    [filter, inSubject],
  )

  const found = visible.findIndex((q) => q.question_id === currentId)
  const index = found === -1 ? 0 : found
  const current = visible[index]

  const goTo = (next: number) => {
    const q = visible[next]
    if (!q) return
    setCurrentId(q.question_id)
    setMapOpen(false)
    if (frameHeight === null) window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // A new question always starts at its top; note whether it needs scrolling.
  const currentQuestionId = current?.question_id
  const [bodyOverflows, setBodyOverflows] = useState(false)
  useLayoutEffect(() => {
    const body = bodyRef.current
    if (!body) return
    body.scrollTo({ top: 0 })
    const check = () => setBodyOverflows(body.scrollHeight > body.clientHeight + 24)
    check()
    const observer = new ResizeObserver(check)
    observer.observe(body)
    return () => observer.disconnect()
  }, [currentQuestionId])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (event.key === 'ArrowRight' && index < visible.length - 1) setCurrentId(visible[index + 1].question_id)
      if (event.key === 'ArrowLeft' && index > 0) setCurrentId(visible[index - 1].question_id)
      // ↑ / ↓ scroll a long question inside its panel, keyboard only.
      if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && bodyRef.current) {
        const body = bodyRef.current
        if (body.scrollHeight > body.clientHeight) {
          event.preventDefault()
          body.scrollBy({ top: event.key === 'ArrowDown' ? 120 : -120, behavior: 'smooth' })
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, visible])

  const sidebar = (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <label className="block">
        <span className="text-xs font-medium text-gray-500 dark:text-slate-400">Ders</span>
        <select
          value={subjectId ?? ''}
          onChange={(event) => onSubjectChange(event.target.value || null)}
          className="mt-1.5 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-medium text-gray-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          <option value="">Tüm dersler</option>
          {subjects.map((s) => (
            <option key={s.subject_id} value={s.subject_id}>
              {s.subject_name}
            </option>
          ))}
        </select>
      </label>

      <div className="grid grid-cols-4 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-slate-800" role="tablist" aria-label="Soru filtresi">
        {filters.map(({ key, label }) => {
          const active = filter === key
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(key)}
              className={`rounded-lg px-1 py-2 text-center text-xs font-semibold transition ${
                active
                  ? 'bg-white text-gray-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                  : 'text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {label}
              <span className="block text-[11px] font-medium tabular-nums opacity-60">{counts[key]}</span>
            </button>
          )
        })}
      </div>

      {visible.length > 0 && (
        <div className="-mx-1 grid min-h-0 flex-1 auto-rows-[2.5rem] grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] content-start gap-1.5 overflow-y-auto px-1 py-1">
          {visible.map((q, i) => {
            const isCurrent = i === index
            return (
              <button
                key={q.question_id}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Soru ${q.sort_order}, ${statusMeta[q.status].label}`}
                aria-current={isCurrent ? 'true' : undefined}
                className={`relative flex items-center justify-center rounded-lg text-xs font-semibold tabular-nums transition ${
                  isCurrent
                    ? 'bg-blue-600 text-white dark:bg-blue-500 dark:text-white'
                    : 'bg-gray-50 text-gray-700 hover:bg-gray-100 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {q.sort_order}
                {q.status !== 'correct' && (
                  <span
                    aria-hidden
                    className={`absolute bottom-1 h-1 w-1 rounded-full ${statusMeta[q.status].dot}`}
                  />
                )}
              </button>
            )
          })}
        </div>
      )}
      <p className="flex shrink-0 gap-4 text-xs text-gray-400 dark:text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.incorrect.dot}`} />
          Yanlış
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.blank.dot}`} />
          Boş
        </span>
      </p>
    </div>
  )

  return (
    <div
      ref={frameRef}
      style={frameHeight ? { height: frameHeight } : undefined}
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:grid-rows-[minmax(0,1fr)]"
    >
      {/* Mobile: list collapses behind a toggle so the question comes first */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setMapOpen((open) => !open)}
          aria-expanded={mapOpen}
          className="flex w-full items-center justify-between rounded-xl bg-gray-100 px-5 py-3 text-sm font-semibold text-gray-900 dark:bg-slate-800 dark:text-slate-100"
        >
          <span>
            Soru listesi · {filters.find((f) => f.key === filter)?.label} ({visible.length})
          </span>
          <span aria-hidden>{mapOpen ? '▴' : '▾'}</span>
        </button>
        {mapOpen && <div className={`${panelClass} mt-2 max-h-[70vh] p-4`}>{sidebar}</div>}
      </div>

      <section className={`${panelClass} flex min-h-0 flex-col`}>
        {current ? (
          <>
            <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto p-5 sm:px-7 sm:py-6 [@media(max-height:780px)]:sm:py-4">
              <QuestionView question={current} />
            </div>
            <div className="flex shrink-0 items-center justify-between gap-4 border-t border-gray-100 px-5 py-3.5 sm:px-7 dark:border-slate-800">
              <div className="min-w-0">
                <p className="text-sm font-semibold tabular-nums text-gray-900 dark:text-slate-100">
                  {index + 1}
                  <span className="font-normal text-gray-400 dark:text-slate-500"> / {visible.length}</span>
                </p>
                <p className="hidden text-xs text-gray-400 lg:block dark:text-slate-500">
                  {bodyOverflows ? '← → soru değiştir · ↑ ↓ kaydır' : '← → ile soru değiştir'}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => goTo(index - 1)}
                  aria-label="Önceki soru"
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-4 text-sm sm:w-32 border border-blue-600 bg-blue-600 font-semibold text-white shadow-sm transition hover:border-blue-700 hover:bg-blue-700 disabled:cursor-not-allowed dark:border-blue-500 dark:bg-blue-500 dark:hover:border-blue-400 dark:hover:bg-blue-400"
                >
                  <span aria-hidden>←</span>
                  <span className="hidden sm:inline">Önceki</span>
                </button>
                {index < visible.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => goTo(index + 1)}
                    className={`${inkButton} h-11 w-36 py-0 sm:w-40`}
                  >
                    Sonraki
                    <span aria-hidden>→</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onFinish}
                    className={`${inkButton} h-11 w-36 py-0 sm:w-40`}
                  >
                    Özete dön
                  </button>
                )}
              </div>
            </div>
          </>
        ) : (
          <p className="py-12 text-center text-sm text-gray-500 dark:text-slate-400">
            {filter === 'incorrect' ? 'Yanlışın yok.' : filter === 'blank' ? 'Boş bıraktığın soru yok.' : 'Soru yok.'}
          </p>
        )}
      </section>

      <aside className={`${panelClass} hidden min-h-0 p-5 lg:block`}>{sidebar}</aside>
    </div>
  )
}
