import { HMGS_PASSING_SCORE } from '../../lib/hmgs'
import { formatExamScore } from '../../lib/exam-score'
import type { AttemptResultListItem } from '../../types/exam-review'
import { isResultEmbargo } from '../../types/exam-review'

export function ScoreRing({ result }: { result: AttemptResultListItem }) {
  const size = 64
  const stroke = 6
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const embargo = isResultEmbargo(result)
  const score = embargo ? 0 : Math.max(0, Math.min(100, result.completion_percent))
  const passed = !embargo && score >= HMGS_PASSING_SCORE

  return (
    <div className="relative h-16 w-16 shrink-0">
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-blue-50 dark:stroke-slate-800"
        />
        {!embargo && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - score / 100)}
            className={passed ? 'stroke-emerald-500' : 'stroke-blue-600 dark:stroke-blue-500'}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="text-sm font-bold tabular-nums text-gray-900 dark:text-slate-100">
          {embargo ? '?' : formatExamScore(result.completion_percent)}
        </span>
        <span className="mt-0.5 text-[10px] font-medium text-gray-400 dark:text-slate-500">
          puan
        </span>
      </div>
    </div>
  )
}

export function AnswerBar({
  correct,
  incorrect,
  blank,
}: {
  correct: number
  incorrect: number
  blank: number
}) {
  const total = correct + incorrect + blank
  const pct = (n: number) => (total > 0 ? (n / total) * 100 : 0)

  return (
    <div className="mt-3">
      <div className="flex h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-slate-800">
        <span className="h-full bg-emerald-500" style={{ width: `${pct(correct)}%` }} />
        <span className="h-full bg-red-400" style={{ width: `${pct(incorrect)}%` }} />
        <span className="h-full bg-gray-300 dark:bg-slate-600" style={{ width: `${pct(blank)}%` }} />
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600 dark:text-slate-400">
        <Legend dot="bg-emerald-500" label={`${correct} doğru`} />
        <Legend dot="bg-red-400" label={`${incorrect} yanlış`} />
        <Legend dot="bg-gray-300 dark:bg-slate-600" label={`${blank} boş`} />
      </div>
    </div>
  )
}

function Legend({ dot, label }: { dot: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className={`h-2 w-2 rounded-full ${dot}`} />
      <span className="tabular-nums">{label}</span>
    </span>
  )
}
