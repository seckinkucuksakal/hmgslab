import { useEffect, useMemo, useState, type MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { getAdminErrorMessage } from '../../lib/admin-errors'
import { routes } from '../../lib/routes'
import { difficultyLabels } from '../../lib/question-form'
import type { QuestionListRow } from '../../lib/question-search'
import { useQuestionSearch } from '../../hooks/useQuestionSearch'
import { QuestionListStatus, QuestionPager } from '../../components/admin/QuestionPager'
import { fetchSubjects, subjectOptionLabel } from '../../lib/subject-catalog'
import type { Subject, Topic } from '../../types/question-bank'
import { primaryButton } from '../../lib/ui'
import {
  AdminEmpty,
  AdminError,
  AdminPageHeader,
  AdminStat,
  AdminStats,
  StatusDot,
  adminGhostButton,
  adminInput,
} from '../../components/admin/AdminUI'

const difficultyTone: Record<QuestionListRow['difficulty'], string> = {
  easy: 'bg-emerald-50 text-emerald-700',
  medium: 'bg-blue-50 text-blue-700',
  hard: 'bg-rose-50 text-rose-700',
}

type BankStats = { total: number; active: number }

export function AdminQuestionsPage() {
  const navigate = useNavigate()
  const list = useQuestionSearch()
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [topics, setTopics] = useState<Topic[]>([])
  const [stats, setStats] = useState<BankStats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [statsKey, setStatsKey] = useState(0)

  useEffect(() => {
    Promise.all([
      fetchSubjects().catch(() => [] as Subject[]),
      supabase
        .from('topics')
        .select('id, subject_id, name, slug, sort_order, is_active, created_at')
        .order('sort_order', { ascending: true }),
    ]).then(([loadedSubjects, topicsResult]) => {
      setSubjects(loadedSubjects)
      setTopics(topicsResult.data ?? [])
    })
  }, [])

  // Whole-bank numbers for the summary boxes (independent of the filters).
  useEffect(() => {
    let cancelled = false
    Promise.all([
      supabase.from('questions').select('id', { count: 'exact', head: true }),
      supabase.from('questions').select('id', { count: 'exact', head: true }).eq('is_active', true),
    ]).then(([all, active]) => {
      if (!cancelled && !all.error && !active.error) setStats({ total: all.count ?? 0, active: active.count ?? 0 })
    })
    return () => {
      cancelled = true
    }
  }, [statsKey])

  const filteredTopics = useMemo(
    () => (list.subjectId ? topics.filter((topic) => topic.subject_id === list.subjectId) : topics),
    [topics, list.subjectId],
  )
  const standardSubjects = subjects.filter((s) => s.is_standard).length
  const filtersActive = Boolean(
    list.search || list.subjectId || list.topicId || list.difficulty || list.active !== 'all',
  )

  const clearFilters = () => {
    list.setSearch('')
    list.setSubjectId('')
    list.setTopicId('')
    list.setDifficulty('')
    list.setActive('all')
  }

  const handleArchiveToggle = async (event: MouseEvent, question: QuestionListRow) => {
    event.preventDefault()
    event.stopPropagation()
    if (togglingId) return
    setTogglingId(question.id)

    const { error: updateError } = await supabase
      .from('questions')
      .update({ is_active: !question.is_active })
      .eq('id', question.id)

    if (updateError) {
      setError(getAdminErrorMessage(updateError))
      setTogglingId(null)
      return
    }

    list.reload()
    setStatsKey((key) => key + 1)
    setTogglingId(null)
  }

  return (
    <div>
      <AdminPageHeader
        title="Sorular"
        description="Soru bankasındaki tüm soruları yönetin."
        action={
          <Link to={routes.yonetimSoruYeni} className={primaryButton}>
            Yeni soru
          </Link>
        }
      />

      <AdminStats>
        <AdminStat label="Toplam soru" value={stats ? stats.total.toLocaleString('tr-TR') : '—'} />
        <AdminStat label="Aktif" value={stats ? stats.active.toLocaleString('tr-TR') : '—'} muted />
        <AdminStat label="Arşivde" value={stats ? (stats.total - stats.active).toLocaleString('tr-TR') : '—'} muted />
        <AdminStat label="Standart ders" value={standardSubjects || '—'} muted />
      </AdminStats>

      <div className="mt-6 rounded-xl border border-gray-200 bg-white p-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))]">
          <div className="relative">
            <svg
              aria-hidden
              viewBox="0 0 20 20"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <circle cx="9" cy="9" r="6" />
              <path d="m14 14 3.5 3.5" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              placeholder="Soru metninde ara…"
              value={list.search}
              onChange={(e) => list.setSearch(e.target.value)}
              className={`${adminInput} pl-9`}
              aria-label="Soru metninde ara"
            />
          </div>
          <select value={list.subjectId} onChange={(e) => list.setSubjectId(e.target.value)} className={adminInput} aria-label="Ders">
            <option value="">Tüm dersler</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subjectOptionLabel(subject)}
              </option>
            ))}
          </select>
          <select value={list.topicId} onChange={(e) => list.setTopicId(e.target.value)} className={adminInput} aria-label="Konu">
            <option value="">Tüm konular</option>
            {filteredTopics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.name}
              </option>
            ))}
          </select>
          <select value={list.difficulty} onChange={(e) => list.setDifficulty(e.target.value)} className={adminInput} aria-label="Zorluk">
            <option value="">Tüm zorluklar</option>
            {Object.entries(difficultyLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <select
            value={list.active}
            onChange={(e) => list.setActive(e.target.value as 'all' | 'active' | 'inactive')}
            className={adminInput}
            aria-label="Durum"
          >
            <option value="all">Tüm durumlar</option>
            <option value="active">Aktif</option>
            <option value="inactive">Arşivde</option>
          </select>
        </div>
        {filtersActive && (
          <div className="mt-2 flex items-center justify-between gap-3 px-1 text-xs text-gray-500">
            <span>
              Filtreyle eşleşen: <span className="font-semibold tabular-nums text-gray-800">{list.total.toLocaleString('tr-TR')}</span>
            </span>
            <button type="button" onClick={clearFilters} className="font-medium text-blue-700 hover:underline">
              Filtreleri temizle
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="mt-4">
          <AdminError>{error}</AdminError>
        </div>
      )}

      <QuestionListStatus state={list} />

      {list.loading && list.rows.length === 0 ? (
        <div className="mt-3 space-y-2" aria-hidden>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-lg bg-gray-100" />
          ))}
        </div>
      ) : list.failed ? null : list.rows.length === 0 ? (
        <div className="mt-3">
          <AdminEmpty>{filtersActive ? 'Bu filtrelerle eşleşen soru yok.' : 'Henüz soru yok.'}</AdminEmpty>
        </div>
      ) : (
        <div className={`mt-3 overflow-x-auto rounded-xl border border-gray-200 bg-white transition-opacity ${list.loading ? 'opacity-60' : ''}`}>
          <table className="w-full min-w-[48rem] text-left text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-xs text-gray-500">
                <th className="px-4 py-3 font-medium">Soru</th>
                <th className="px-4 py-3 font-medium">Ders › Konu</th>
                <th className="px-4 py-3 font-medium">Zorluk</th>
                <th className="px-4 py-3 font-medium">Durum</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {list.rows.map((question) => {
                const legacy = subjects.find((s) => s.id === question.subject_id)?.is_standard === false
                return (
                  <tr
                    key={question.id}
                    onClick={() => navigate(routes.yonetimSoruDuzenle(question.id))}
                    className={`cursor-pointer align-top hover:bg-gray-50/80 ${question.is_active ? '' : 'text-gray-400'}`}
                  >
                    <td className="max-w-[28rem] px-4 py-3">
                      <p className={`line-clamp-2 leading-relaxed ${question.is_active ? 'text-gray-900' : ''}`}>
                        {question.question_text}
                      </p>
                    </td>
                    <td className="max-w-[16rem] px-4 py-3">
                      <div className={`truncate ${question.is_active ? 'text-gray-800' : ''}`}>
                        {question.subjects?.name ?? '—'}
                        {legacy && (
                          <span className="ml-1.5 rounded bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-700">kapsam dışı</span>
                        )}
                      </div>
                      <div className="truncate text-xs text-gray-500">{question.topics?.name ?? '—'}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${difficultyTone[question.difficulty]}`}>
                        {difficultyLabels[question.difficulty]}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <StatusDot tone={question.is_active ? 'green' : 'gray'}>
                        {question.is_active ? 'Aktif' : 'Arşivde'}
                      </StatusDot>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={(event) => void handleArchiveToggle(event, question)}
                        disabled={togglingId !== null}
                        className={`${adminGhostButton} px-2.5 py-1 text-xs`}
                      >
                        {togglingId === question.id ? 'Kaydediliyor…' : question.is_active ? 'Arşivle' : 'Aktifleştir'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <QuestionPager state={list} />
    </div>
  )
}
