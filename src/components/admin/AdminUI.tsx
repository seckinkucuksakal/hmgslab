import type { ReactNode } from 'react'

/** Shared look for the admin screens (matches the Ödemeler page). */

export const adminInput =
  'w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-50 disabled:text-gray-500'

export const adminLabel = 'mb-1.5 block text-xs font-medium text-gray-600'

export const adminGhostButton =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 transition hover:border-gray-300 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50'

export function AdminPageHeader({
  title,
  description,
  action,
}: {
  title: string
  description?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function AdminStats({ children }: { children: ReactNode }) {
  return <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</dl>
}

export function AdminStat({ label, value, muted = false }: { label: string; value: ReactNode; muted?: boolean }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white px-4 py-3">
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className={`mt-1 text-xl font-semibold tabular-nums tracking-tight ${muted ? 'text-gray-700' : 'text-gray-900'}`}>
        {value}
      </dd>
    </div>
  )
}

export type ChipOption<T extends string> = { key: T; label: string; count?: number }

export function AdminChips<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: ChipOption<T>[]
  value: T
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {options.map((option) => {
        const active = option.key === value
        return (
          <button
            key={option.key}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.key)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
              active
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
            }`}
          >
            {option.label}
            {option.count !== undefined && (
              <span className={`tabular-nums ${active ? 'text-blue-100' : 'text-gray-400'}`}>{option.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** White rounded panel; with a title it gets a header row. */
export function AdminPanel({
  title,
  description,
  action,
  children,
  className = '',
}: {
  title?: string
  description?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`rounded-xl border border-gray-200 bg-white ${className}`}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-gray-500">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export type DotTone = 'green' | 'amber' | 'red' | 'gray' | 'blue'

const dotColor: Record<DotTone, string> = {
  green: 'bg-emerald-500',
  amber: 'bg-amber-400',
  red: 'bg-red-500',
  gray: 'bg-gray-300',
  blue: 'bg-blue-500',
}
const dotText: Record<DotTone, string> = {
  green: 'text-emerald-700',
  amber: 'text-amber-700',
  red: 'text-red-700',
  gray: 'text-gray-500',
  blue: 'text-blue-700',
}

export function StatusDot({ tone, children }: { tone: DotTone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium ${dotText[tone]}`}>
      <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${dotColor[tone]}`} />
      {children}
    </span>
  )
}

export function AdminEmpty({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-gray-200 px-4 py-10 text-center text-sm text-gray-500">
      {children}
    </p>
  )
}

export function AdminError({ children, onRetry }: { children: ReactNode; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-700">
      <span>{children}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="font-semibold underline">
          Yeniden dene
        </button>
      )}
    </div>
  )
}
