import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import { getAdminErrorMessage } from '../../lib/admin-errors'
import { slugify } from '../../lib/slugify'
import {
  fetchSubjects,
  isCatalogComplete,
  legacySubjectsOnly,
  standardSubjectsOnly,
} from '../../lib/subject-catalog'
import type { Subject, Topic } from '../../types/question-bank'
import { PageLoading } from '../../components/PageLoading'
import { primaryButton } from '../../lib/ui'
import {
  AdminError,
  AdminPageHeader,
  AdminPanel,
  AdminStat,
  AdminStats,
  StatusDot,
  adminGhostButton,
  adminInput,
  adminLabel,
} from '../../components/admin/AdminUI'

type LegacySubjectReport = {
  subject_id: string
  subject_name: string
  topic_count: number
  question_count: number
  exam_question_count: number
}


export function AdminCatalogPage() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [topics, setTopics] = useState<Topic[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [legacyReport, setLegacyReport] = useState<LegacySubjectReport[]>([])
  const [topicSubjectId, setTopicSubjectId] = useState('')
  const [topicName, setTopicName] = useState('')
  const [openSubjectId, setOpenSubjectId] = useState<string | null>(null)
  const [questionRefs, setQuestionRefs] = useState<{ subject_id: string; topic_id: string }[]>([])

  const loadData = async () => {
    setLoading(true)
    try {
      const [loadedSubjects, topicsResult, reportResult, questionsResult] = await Promise.all([
        fetchSubjects(),
        supabase
          .from('topics')
          .select('id, subject_id, name, slug, sort_order, is_active, created_at')
          .order('sort_order', { ascending: true }),
        supabase.rpc('admin_legacy_subject_report'),
        supabase.from('questions').select('subject_id, topic_id'),
      ])

      setSubjects(loadedSubjects)
      setTopics(topicsResult.data ?? [])
      setLegacyReport((reportResult.data ?? []) as LegacySubjectReport[])
      setQuestionRefs(questionsResult.data ?? [])
    } catch (loadError) {
      setError(getAdminErrorMessage(loadError as Error))
    }
    setLoading(false)
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleAddTopic = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setSuccess(null)

    if (!topicSubjectId) {
      setError('Ders seçimi zorunludur.')
      return
    }
    if (!topicName.trim()) {
      setError('Konu adı zorunludur.')
      return
    }

    const subjectTopics = topics.filter((t) => t.subject_id === topicSubjectId)
    const slug = slugify(topicName)
    if (subjectTopics.some((t) => t.slug === slug)) {
      setError('Bu derste aynı adlı bir konu zaten var.')
      return
    }

    const { error: insertError } = await supabase.from('topics').insert({
      subject_id: topicSubjectId,
      name: topicName.trim(),
      slug,
      sort_order: subjectTopics.length + 1,
    })

    if (insertError) {
      setError(getAdminErrorMessage(insertError))
      return
    }

    setTopicName('')
    setSuccess('Konu eklendi.')
    await loadData()
  }

  const toggleSubjectActive = async (subject: Subject) => {
    const { error: updateError } = await supabase
      .from('subjects')
      .update({ is_active: !subject.is_active })
      .eq('id', subject.id)

    if (updateError) {
      setError(getAdminErrorMessage(updateError))
      return
    }

    await loadData()
  }

  const toggleTopicActive = async (topic: Topic) => {
    const { error: updateError } = await supabase
      .from('topics')
      .update({ is_active: !topic.is_active })
      .eq('id', topic.id)

    if (updateError) {
      setError(getAdminErrorMessage(updateError))
      return
    }

    await loadData()
  }

  const questionCounts = useMemo(() => {
    const bySubject = new Map<string, number>()
    const byTopic = new Map<string, number>()
    for (const q of questionRefs) {
      bySubject.set(q.subject_id, (bySubject.get(q.subject_id) ?? 0) + 1)
      byTopic.set(q.topic_id, (byTopic.get(q.topic_id) ?? 0) + 1)
    }
    return { bySubject, byTopic }
  }, [questionRefs])

  if (loading) return <PageLoading label="Dersler yükleniyor…" />

  const standardSubjects = standardSubjectsOnly(subjects)
  const legacySubjects = legacySubjectsOnly(subjects)
  const reportBySubject = new Map(legacyReport.map((row) => [row.subject_id, row]))
  const topicsOf = (subjectId: string) =>
    topics.filter((t) => t.subject_id === subjectId).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
  const activeTopics = topics.filter((t) => t.is_active).length

  const openSubject = (subjectId: string) => {
    setOpenSubjectId((current) => (current === subjectId ? null : subjectId))
    setTopicSubjectId(subjectId)
    setSuccess(null)
  }

  return (
    <div>
      <AdminPageHeader
        title="Dersler ve Konular"
        description={`Ders kapsamı sabittir (${standardSubjects.length} standart ders). Derslerin altına konu ekleyip yönetebilirsiniz.`}
      />

      <AdminStats>
        <AdminStat label="Standart ders" value={standardSubjects.length} />
        <AdminStat label="Konu" value={topics.length} muted />
        <AdminStat label="Aktif konu" value={activeTopics} muted />
        <AdminStat label="Soru" value={questionRefs.length.toLocaleString('tr-TR')} muted />
      </AdminStats>

      {!isCatalogComplete(subjects) && (
        <p className="mt-4 rounded-lg bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          Standart ders kataloğu beklenenden farklı. Veritabanı migration'larının uygulandığını kontrol edin.
        </p>
      )}
      {error && (
        <div className="mt-4">
          <AdminError>{error}</AdminError>
        </div>
      )}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <AdminPanel title="Standart dersler" description="Bir derse tıklayınca konuları açılır.">
          <ol className="divide-y divide-gray-100">
            {standardSubjects.map((subject) => {
              const subjectTopics = topicsOf(subject.id)
              const open = openSubjectId === subject.id
              return (
                <li key={subject.id}>
                  <button
                    type="button"
                    onClick={() => openSubject(subject.id)}
                    aria-expanded={open}
                    className={`flex w-full items-center gap-4 px-5 py-3 text-left text-sm transition hover:bg-gray-50 ${open ? 'bg-gray-50' : ''}`}
                  >
                    <span className="w-6 shrink-0 text-right tabular-nums text-gray-400">{subject.sort_order}</span>
                    <span className="min-w-0 flex-1 truncate font-medium text-gray-900">{subject.name}</span>
                    <span className="shrink-0 tabular-nums text-xs text-gray-500">
                      {subjectTopics.length} konu · {questionCounts.bySubject.get(subject.id) ?? 0} soru
                    </span>
                    <svg
                      aria-hidden
                      viewBox="0 0 20 20"
                      className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${open ? 'rotate-90' : ''}`}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="m8 5 5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  {open && (
                    <div className="border-t border-gray-100 bg-gray-50/60 px-5 py-2">
                      {subjectTopics.length === 0 ? (
                        <p className="py-3 pl-10 text-sm text-gray-500">Bu derste henüz konu yok.</p>
                      ) : (
                        <ul className="divide-y divide-gray-100">
                          {subjectTopics.map((topic) => (
                            <li key={topic.id} className="flex items-center gap-3 py-2.5 pl-10 text-sm">
                              <span className={`min-w-0 flex-1 truncate ${topic.is_active ? 'text-gray-800' : 'text-gray-400'}`}>
                                {topic.name}
                              </span>
                              <span className="shrink-0 tabular-nums text-xs text-gray-500">
                                {questionCounts.byTopic.get(topic.id) ?? 0} soru
                              </span>
                              <StatusDot tone={topic.is_active ? 'green' : 'gray'}>{topic.is_active ? 'Aktif' : 'Pasif'}</StatusDot>
                              <button
                                type="button"
                                onClick={() => void toggleTopicActive(topic)}
                                className={`${adminGhostButton} px-2.5 py-1 text-xs`}
                              >
                                {topic.is_active ? 'Pasifleştir' : 'Aktifleştir'}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        </AdminPanel>

        <div className="space-y-6 lg:sticky lg:top-24">
          <AdminPanel title="Yeni konu">
            <form onSubmit={handleAddTopic} className="space-y-3 p-5">
              <div>
                <label htmlFor="topicSubject" className={adminLabel}>
                  Ders
                </label>
                <select
                  id="topicSubject"
                  value={topicSubjectId}
                  onChange={(e) => setTopicSubjectId(e.target.value)}
                  className={adminInput}
                >
                  <option value="">Seçin</option>
                  {standardSubjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="topicName" className={adminLabel}>
                  Konu adı
                </label>
                <input
                  id="topicName"
                  value={topicName}
                  onChange={(e) => setTopicName(e.target.value)}
                  placeholder="Örn. Aile Hukuku"
                  className={adminInput}
                />
              </div>
              <button type="submit" className={`${primaryButton} w-full`}>
                Konu ekle
              </button>
              {success && <p className="text-center text-xs font-medium text-emerald-700">{success}</p>}
            </form>
          </AdminPanel>

          {legacySubjects.length > 0 && (
            <AdminPanel
              title="Kapsam dışı eski dersler"
              description="Standart listede yok; yeni soru bağlanamaz. İlgili sorular elle sınıflandırılmalı."
            >
              <ul className="divide-y divide-gray-100">
                {legacySubjects.map((subject) => {
                  const report = reportBySubject.get(subject.id)
                  return (
                    <li key={subject.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-gray-900">{subject.name}</p>
                        <p className="text-xs text-gray-500">
                          {report
                            ? `${report.topic_count} konu · ${report.question_count} soru · ${report.exam_question_count} denemede`
                            : subject.slug}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void toggleSubjectActive(subject)}
                        className={`${adminGhostButton} px-2.5 py-1 text-xs`}
                      >
                        {subject.is_active ? 'Pasifleştir' : 'Aktifleştir'}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </AdminPanel>
          )}
        </div>
      </div>
    </div>
  )
}
