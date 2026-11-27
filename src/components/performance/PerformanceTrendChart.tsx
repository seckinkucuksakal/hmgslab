import { HMGS_PASSING_SCORE } from '../../lib/hmgs'
import type { RecentExamPerformance } from '../../types/performance'
import { formatScore } from './tone'

type PerformanceTrendChartProps = {
  exams: RecentExamPerformance[]
}

/** Score per exam, oldest → newest, with the pass mark as a dashed line. */
export function PerformanceTrendChart({ exams }: PerformanceTrendChartProps) {
  const points = [...exams].reverse().slice(-12)

  if (points.length < 2) {
    return (
      <div className="flex h-full min-h-32 items-center justify-center rounded-xl bg-gray-50 text-sm text-gray-500 dark:text-slate-400">
        Grafik için en az iki deneme gerekir.
      </div>
    )
  }

  const width = 600
  const height = 200
  const padX = 16
  const padTop = 22
  const padBottom = 10
  const x = (i: number) => padX + (i / (points.length - 1)) * (width - padX * 2)
  const y = (p: number) => padTop + (1 - p / 100) * (height - padTop - padBottom)

  const line = points.map((p, i) => `${x(i)},${y(p.correct_percent)}`).join(' ')
  const area = `${x(0)},${y(0)} ${line} ${x(points.length - 1)},${y(0)}`
  const last = points[points.length - 1]

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-full w-full text-gray-900 dark:text-slate-100"
      role="img"
      aria-label="Son denemelerdeki puanların"
    >
      <polygon points={area} fill="currentColor" fillOpacity={0.05} />
      <line
        x1={padX}
        x2={width - padX}
        y1={y(HMGS_PASSING_SCORE)}
        y2={y(HMGS_PASSING_SCORE)}
        stroke="currentColor"
        strokeOpacity={0.35}
        strokeDasharray="5 5"
        vectorEffect="non-scaling-stroke"
      />
      <text
        x={padX}
        y={y(HMGS_PASSING_SCORE) - 6}
        textAnchor="start"
        className="fill-current text-[11px] font-semibold opacity-50"
      >
        Baraj {HMGS_PASSING_SCORE}
      </text>
      <polyline
        points={line}
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      {points.map((p, i) => (
        <circle key={p.attempt_id} cx={x(i)} cy={y(p.correct_percent)} r={4} fill="currentColor">
          <title>
            {p.exam_title}: {formatScore(p.correct_percent)} puan
          </title>
        </circle>
      ))}
      <text
        x={x(points.length - 1)}
        y={y(last.correct_percent) - 10}
        textAnchor="end"
        className="fill-current text-[13px] font-bold"
      >
        {formatScore(last.correct_percent)}
      </text>
    </svg>
  )
}
