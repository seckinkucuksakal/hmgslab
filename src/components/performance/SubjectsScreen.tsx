import { useMemo, useState } from 'react'
import { useFillViewport } from '../../hooks/useFillViewport'
import type { SubjectPerformanceStat, TopicPerformanceStat } from '../../types/performance'
import type { Topic } from '../../types/question-bank'
import { panelClass, statusMeta } from '../result/status-styles'
import { scoreTone } from './tone'

/** A row in the list: a subject from the catalogue, with or without results. */
export type SubjectEntry = {
  subject_id: string
  subject_name: string
  stat: SubjectPerformanceStat | null
}

type Sort = 'weak' | 'order'

function Bar({ percent }: { percent: number }) {
  return (
    <span className="block h-1 rounded-full bg-gray-100 dark:bg-slate-800">
      <span
        className="block h-full rounded-full bg-blue-600 dark:bg-blue-500"
        style={{ width: `${percent}%` }}
      />
    </span>
  )
}

function SubjectDetail({
  entry,
  topics,
  topicStats,
}: {
  entry: SubjectEntry
  topics: Topic[]
  topicStats: TopicPerformanceStat[]
}) {
  const stat = entry.stat
  const rows = useMemo(() => {
    const byId = new Map(topicStats.filter((t) => t.subject_id === entry.subject_id).map((t) => [t.topic_id, t]))
    const list = topics
      .filter((t) => t.subject_id === entry.subject_id)
      .map((t) => ({ id: t.id, name: t.name, stat: byId.get(t.id) ?? null }))
    const known = new Set(list.map((r) => r.id))
    for (const t of byId.values()) {
      if (!known.has(t.topic_id)) list.push({ id: t.topic_id, name: t.topic_name, stat: t })
    }
    // Weakest topics first; topics without answers last.
    return list.sort((a, b) => {
      if (!a.stat || !b.stat) return a.stat ? -1 : b.stat ? 1 : 0
      return a.stat.correct_percent - b.stat.correct_percent
    })
  }, [entry.subject_id, topics, topicStats])

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0">
        <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100">{entry.subject_name}</h2>
        {stat ? (
          <>
            <p className="mt-2 flex items-baseline gap-2">
              <span className={`text-5xl font-bold tabular-nums tracking-tight ${scoreTone(stat.correct_percent)}`}>
                %{stat.correct_percent}
              </span>
              <span className="text-sm text-gray-400 dark:text-slate-500">
                {stat.answered} / {stat.total} soru cevaplandı
              </span>
            </p>
            <dl className="mt-4 grid grid-cols-3 divide-x divide-gray-200 border-y border-gray-200 py-3 dark:divide-slate-800 dark:border-slate-800">
              {(['correct', 'incorrect', 'blank'] as const).map((key) => (
                <div key={key} className="px-3 first:pl-0">
                  <dt className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-slate-400">
                    <span className={`h-1.5 w-1.5 rounded-full ${statusMeta[key].dot}`} aria-hidden />
                    {statusMeta[key].label}
                  </dt>
                  <dd className="text-xl font-bold tabular-nums text-gray-900 dark:text-slate-100">{stat[key]}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <p className="mt-2 text-sm text-gray-500 dark:text-slate-400">Bu derste henüz soru çözmedin.</p>
        )}
      </div>

      {rows.length > 0 && (
        <>
          <h3 className="mt-5 shrink-0 text-sm font-medium text-gray-500 dark:text-slate-400">Konular</h3>
          <ul className="mt-1 min-h-0 flex-1 overflow-y-auto">
            {rows.map((row) => (
              <li key={row.id} className="border-b border-gray-100 py-2.5 last:border-0 dark:border-slate-800">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm text-gray-900 dark:text-slate-100">{row.name}</span>
                  {row.stat ? (
                    <span className="shrink-0 text-sm tabular-nums">
                      <span className="mr-1.5 text-xs text-gray-400 dark:text-slate-500">
                        {row.stat.correct}/{row.stat.answered}
                      </span>
                      <span className={`font-bold ${scoreTone(row.stat.correct_percent)}`}>
                        %{row.stat.correct_percent}
                      </span>
                    </span>
                  ) : (
                    <span className="shrink-0 text-xs text-gray-400 dark:text-slate-500">—</span>
                  )}
                </div>
                {row.stat && (
                  <span className="mt-1.5 block">
                    <Bar percent={row.stat.correct_percent} />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

type SubjectsScreenProps = {
  entries: SubjectEntry[]
  topics: Topic[]
  topicStats: TopicPerformanceStat[]
  selectedId: string | null
  onSelect: (id: string) => void
}

export function SubjectsScreen({ entries, topics, topicStats, selectedId, onSelect }: SubjectsScreenProps) {
  const { ref, height } = useFillViewport()
  const [sort, setSort] = useState<Sort>('weak')

  const sorted = useMemo(() => {
    if (sort === 'order') return entries
    return [...entries].sort((a, b) => {
      if (!a.stat || !b.stat) return a.stat ? -1 : b.stat ? 1 : 0
      return a.stat.correct_percent - b.stat.correct_percent
    })
  }, [entries, sort])

  const selected = entries.find((e) => e.subject_id === selectedId) ?? sorted[0] ?? null

  return (
    <div
      ref={ref}
      style={height ? { height } : undefined}
      className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]"
    >
      <section className={`${panelClass} flex min-h-0 flex-col p-6 sm:p-7`}>
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-gray-200 pb-3 dark:border-slate-800">
          <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100">Dersler</h2>
          <div className="grid grid-cols-2 gap-1 rounded-full bg-gray-100 p-1 text-xs font-semibold dark:bg-slate-800">
            {(
              [
                ['weak', 'Zayıftan'],
                ['order', 'Sırayla'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSort(key)}
                aria-pressed={sort === key}
                className={`rounded-full px-3 py-1 transition ${
                  sort === key
                    ? 'bg-white text-gray-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                    : 'text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <ul className="grid min-h-0 flex-1 content-start overflow-y-auto sm:grid-cols-2 sm:gap-x-8">
          {sorted.map((entry) => {
            const active = selected?.subject_id === entry.subject_id
            return (
              <li key={entry.subject_id} className="border-b border-gray-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onSelect(entry.subject_id)}
                  aria-current={active ? 'true' : undefined}
                  className={`-mx-2 block w-[calc(100%+1rem)] rounded-lg px-2 py-2.5 text-left transition [@media(max-height:780px)]:py-1.5 ${
                    active ? 'bg-gray-100 dark:bg-slate-800' : 'hover:bg-gray-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-semibold text-gray-900 dark:text-slate-100">
                      {entry.subject_name}
                    </span>
                    {entry.stat ? (
                      <span className={`shrink-0 text-sm font-bold tabular-nums ${scoreTone(entry.stat.correct_percent)}`}>
                        %{entry.stat.correct_percent}
                      </span>
                    ) : (
                      <span className="shrink-0 text-xs text-gray-400 dark:text-slate-500">—</span>
                    )}
                  </span>
                  <span className="mt-1.5 block [@media(max-height:780px)]:mt-1">
                    <Bar percent={entry.stat?.correct_percent ?? 0} />
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <section className={`${panelClass} order-first min-h-0 p-6 sm:p-7 lg:order-none`}>
        {selected ? (
          <SubjectDetail entry={selected} topics={topics} topicStats={topicStats} />
        ) : (
          <p className="text-sm text-gray-500 dark:text-slate-400">Ders verisi yok.</p>
        )}
      </section>
    </div>
  )
}
