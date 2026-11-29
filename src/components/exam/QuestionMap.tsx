import { useEffect, useRef } from 'react'
import type { QuestionFilter } from '../../lib/exam-flags'

const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600'

const filterLabels: Record<QuestionFilter, string> = {
  all: 'Tümü',
  blank: 'Boş',
  flagged: 'İşaretli',
}

type MapQuestion = { id: string; sort_order: number }

type QuestionMapProps = {
  questions: MapQuestion[]
  currentIndex: number
  answered: Set<string>
  flagged: Set<string>
  filter: QuestionFilter
  onFilter: (filter: QuestionFilter) => void
  /** indexes that match the filter (the current question is always included) */
  visibleIndexes: number[]
  onSelect: (index: number) => void
  onClose: () => void
}

/**
 * All questions at a glance, opened from the bottom bar: a bottom sheet on
 * phones, a panel above the bar on larger screens. Answered, blank and
 * flagged questions look different; tapping a number jumps there.
 */
export function QuestionMap({
  questions,
  currentIndex,
  answered,
  flagged,
  filter,
  onFilter,
  visibleIndexes,
  onSelect,
  onClose,
}: QuestionMapProps) {
  const currentRef = useRef<HTMLButtonElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'center' })
    currentRef.current?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const counts: Record<QuestionFilter, number> = {
    all: questions.length,
    blank: questions.length - answered.size,
    flagged: questions.filter((q) => flagged.has(q.id)).length,
  }

  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-labelledby="question-map-title">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Kapat"
        onClick={onClose}
        className="question-map-fade absolute inset-0 h-full w-full cursor-default bg-gray-900/30"
      />
      <div className="question-map-in absolute inset-x-0 bottom-0 flex max-h-[78dvh] flex-col rounded-t-2xl border border-gray-200 bg-white shadow-2xl sm:inset-x-auto sm:bottom-24 sm:left-1/2 sm:w-[min(42rem,calc(100vw-3rem))] sm:-translate-x-1/2 sm:rounded-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex shrink-0 items-center justify-between gap-3 px-5 pb-3 pt-4">
          <div>
            <h2 id="question-map-title" className="text-base font-semibold text-gray-900 dark:text-slate-100">
              Sorular
            </h2>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-slate-400">
              {answered.size} / {questions.length} cevaplandı
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Soru haritasını kapat"
            className={`rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 ${focusRing}`}
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
              <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 pb-3 dark:border-slate-800">
          <div role="group" aria-label="Soru filtresi" className="flex flex-wrap gap-1.5">
            {(Object.keys(filterLabels) as QuestionFilter[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={filter === key}
                onClick={() => onFilter(key)}
                className={`min-h-9 rounded-full border px-3 py-1 text-xs font-medium ${focusRing} ${
                  filter === key
                    ? 'border-blue-600 bg-blue-600 text-white dark:bg-blue-500'
                    : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
              >
                {filterLabels[key]} ({counts[key]})
              </button>
            ))}
          </div>
          <ul className="flex items-center gap-3 text-[11px] text-gray-500 dark:text-slate-400" aria-hidden>
            <li className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm border border-gray-400 bg-gray-100" /> Cevaplı
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm border border-gray-200 bg-white" /> Boş
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-500" /> İşaretli
            </li>
          </ul>
        </div>

        <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
          {visibleIndexes.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-500">Bu filtrede soru yok.</p>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5" role="group" aria-label="Soru numaraları">
              {visibleIndexes.map((index) => {
                const question = questions[index]
                const isCurrent = index === currentIndex
                const isAnswered = answered.has(question.id)
                const isFlagged = flagged.has(question.id)
                return (
                  <button
                    key={question.id}
                    ref={isCurrent ? currentRef : undefined}
                    type="button"
                    onClick={() => onSelect(index)}
                    aria-current={isCurrent ? 'step' : undefined}
                    aria-label={`Soru ${question.sort_order}${isAnswered ? ', cevaplandı' : ', boş'}${isFlagged ? ', işaretli' : ''}`}
                    className={`relative h-11 touch-manipulation rounded-md border text-sm font-medium tabular-nums ${focusRing} ${
                      isCurrent
                        ? 'border-blue-600 bg-blue-600 text-white dark:bg-blue-500'
                        : isAnswered
                          ? 'border-gray-400 bg-gray-100 text-gray-900'
                          : 'border-gray-200 text-gray-600 hover:border-gray-400'
                    }`}
                  >
                    {question.sort_order}
                    {isFlagged && (
                      <span aria-hidden className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white dark:ring-slate-900" />
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
