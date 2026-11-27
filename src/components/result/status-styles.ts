import type { ReviewQuestionStatus } from '../../types/exam-review'

/**
 * The result screens are monochrome; colour is kept for one job only:
 * a small marker that says doğru / yanlış / boş.
 */
export const statusMeta: Record<
  ReviewQuestionStatus,
  { label: string; dot: string; text: string; bar: string }
> = {
  correct: {
    label: 'Doğru',
    dot: 'bg-emerald-600 dark:bg-emerald-400',
    text: 'text-emerald-700 dark:text-emerald-400',
    bar: 'bg-emerald-600 dark:bg-emerald-400',
  },
  incorrect: {
    label: 'Yanlış',
    dot: 'bg-red-500 dark:bg-red-400',
    text: 'text-red-600 dark:text-red-400',
    bar: 'bg-red-500 dark:bg-red-400',
  },
  blank: {
    label: 'Boş',
    dot: 'bg-gray-300 dark:bg-slate-600',
    text: 'text-gray-500 dark:text-slate-400',
    bar: 'bg-gray-300 dark:bg-slate-600',
  },
}

/** Flat panel: no shadow, hairline border. */
export const panelClass =
  'rounded-2xl border border-gray-200 bg-white dark:border-slate-800 dark:bg-slate-900'

/** Site-blue action button. */
export const inkButton =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:hover:bg-blue-600 dark:bg-blue-500 dark:hover:bg-blue-400 dark:disabled:hover:bg-blue-500'

export const quietButton =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:hover:bg-blue-600 dark:bg-blue-500 dark:hover:bg-blue-400 dark:disabled:hover:bg-blue-500'

export function percentOf(part: number, total: number): number {
  if (total <= 0) return 0
  return Math.round((part / total) * 100)
}
