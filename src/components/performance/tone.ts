import { HMGS_PASSING_SCORE } from '../../lib/hmgs'

/** Below this a subject or exam is flagged as weak. */
export const WEAK_THRESHOLD = 50

/**
 * Good / bad is shown with text colour only, never with filled blocks:
 * at or above the pass mark green, clearly weak red, in between neutral.
 */
export function scoreTone(percent: number): string {
  if (percent >= HMGS_PASSING_SCORE) return 'text-emerald-700 dark:text-emerald-400'
  if (percent < WEAK_THRESHOLD) return 'text-red-600 dark:text-red-400'
  return 'text-gray-900 dark:text-slate-100'
}

export function formatScore(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return rounded.toLocaleString('tr-TR', {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 1,
    maximumFractionDigits: 1,
  })
}
