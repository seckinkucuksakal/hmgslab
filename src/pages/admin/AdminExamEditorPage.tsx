import { backLink, primaryButton } from '../../lib/ui'
import { adminInput, adminLabel } from '../../components/admin/AdminUI'
import { PageLoading } from '../../components/PageLoading'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { getAdminErrorMessage } from '../../lib/admin-errors'
import { routes } from '../../lib/routes'
import {
  adminPublishExamResults,
  istanbulLocalToTimestamptz,
} from '../../lib/live-exam'
import { formatIstanbulDateTimeShort } from '../../lib/istanbul-time'
import { difficultyLabels } from '../../lib/question-form'
import { fetchQuestionsByIds } from '../../lib/question-search'
import { useQuestionSearch } from '../../hooks/useQuestionSearch'
import { useConfirm } from '../../hooks/useConfirm'
import { QuestionListStatus, QuestionPager } from '../../components/admin/QuestionPager'
import {
  validateExamForm,
  type ExamFormErrors,
  type ExamFormValues,
} from '../../types/exam'
import type { ExamMode, ResultsPublishMode } from '../../types/exam'
import {
  fetchSubjects,
  standardSubjectsOnly,
  subjectOptionLabel,
} from '../../lib/subject-catalog'
import type { Difficulty, Subject, Topic } from '../../types/question-bank'

type BankQuestion = {
  id: string
  question_text: string
  difficulty: Difficulty
  subject_id: string
  topic_id: string
  subjects: { name: string } | null
  topics: { name: string } | null
}

const inputClass = adminInput
const labelClass = adminLabel
const fieldErrorClass = 'mt-1 text-xs text-red-600'
const filterClass = adminInput
/** Each editor section sits in its own white card. */
const sectionClass = 'mb-5 rounded-xl border border-gray-200 bg-white p-5'
const sectionTitleClass = 'text-sm font-semibold text-gray-900'

function parseIstanbulDateTime(iso: string): { date: string; time: string } {
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso))

  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso))

  return { date, time }
}

type SchedulePreview = {
  lobby: Date
  start: Date
  lateEntry: Date
  end: Date
  results: Date
}

type AdminExamEditorPageProps = {
  examId?: string
}

export function AdminExamEditorPage({ examId }: AdminExamEditorPageProps) {
  const navigate = useNavigate()
  const confirm = useConfirm()
  const isEditing = Boolean(examId)

  const [values, setValues] = useState<ExamFormValues>({
    title: '',
    description: '',
    durationMinutes: 120,
    isActive: false,
    examMode: 'practice',
    scheduledDate: '',
    scheduledTime: '',
    lobbyOffsetMinutes: 30,
    lateEntryMinutes: 10,
    resultsDelayMinutes: 30,
    resultsPublishMode: 'delay',
    resultsPublishDate: '',
    resultsPublishTime: '',
  })
  const [hasAttempts, setHasAttempts] = useState(false)
  const [loadedResultsPublishAt, setLoadedResultsPublishAt] = useState<
    string | null
  >(null)
  const [publishingResults, setPublishingResults] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  // Details of every selected question, kept across bank pages/filters.
  const [selectedCache, setSelectedCache] = useState<Map<string, BankQuestion>>(
    () => new Map(),
  )
  const bank = useQuestionSearch({ forceActive: true })
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [topics, setTopics] = useState<Topic[]>([])
  const [loading, setLoading] = useState(isEditing)
  const [saving, setSaving] = useState(false)
  const [submitAttempted, setSubmitAttempted] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<ExamFormErrors>({})
  const [generalError, setGeneralError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [schedulePreview, setSchedulePreview] = useState<SchedulePreview | null>(
    null,
  )

  useEffect(() => {
    Promise.all([
      fetchSubjects().catch(() => [] as Subject[]),
      supabase
        .from('topics')
        .select('id, subject_id, name, slug, sort_order, is_active, created_at')
        .order('sort_order', { ascending: true }),
    ]).then(([subjectsResult, topicsResult]) => {
      setSubjects(subjectsResult)
      setTopics(topicsResult.data ?? [])
    })
  }, [])

  useEffect(() => {
    if (!examId) return

    setLoading(true)

    Promise.all([
      supabase.from('exams').select('*').eq('id', examId).single(),
      supabase
        .from('exam_attempts')
        .select('id', { count: 'exact', head: true })
        .eq('exam_id', examId)
        .then((result) => setHasAttempts((result.count ?? 0) > 0)),
      supabase
        .from('exam_questions')
        .select('question_id, sort_order')
        .eq('exam_id', examId)
        .order('sort_order', { ascending: true }),
    ]).then(async ([examResult, , linksResult]) => {
      if (examResult.error || !examResult.data) {
        setGeneralError('Deneme yüklenemedi.')
        setLoading(false)
        return
      }

      const exam = examResult.data
      const ids = (linksResult.data ?? []).map((row) => row.question_id)

      const scheduled =
        exam.exam_mode === 'scheduled' && exam.scheduled_start_at
          ? parseIstanbulDateTime(exam.scheduled_start_at)
          : null

      const resultsScheduled =
        exam.exam_mode === 'scheduled' && exam.results_publish_at
          ? parseIstanbulDateTime(exam.results_publish_at)
          : null

      const useCustomResults = Boolean(exam.results_publish_at_override)

      setValues({
        title: exam.title,
        description: exam.description ?? '',
        durationMinutes: exam.duration_minutes,
        isActive: exam.is_active,
        examMode: (exam.exam_mode as ExamMode) ?? 'practice',
        scheduledDate: scheduled?.date ?? '',
        scheduledTime: scheduled?.time ?? '',
        lobbyOffsetMinutes: exam.lobby_offset_minutes ?? 30,
        lateEntryMinutes: exam.late_entry_minutes ?? 10,
        resultsDelayMinutes: exam.results_delay_minutes ?? 30,
        resultsPublishMode: useCustomResults ? 'custom' : 'delay',
        resultsPublishDate: useCustomResults ? (resultsScheduled?.date ?? '') : '',
        resultsPublishTime: useCustomResults ? (resultsScheduled?.time ?? '') : '',
      })
      setLoadedResultsPublishAt(exam.results_publish_at ?? null)
      setSelectedIds(ids)

      if (ids.length > 0) {
        try {
          const linked = await fetchQuestionsByIds(ids)
          setSelectedCache((current) => {
            const next = new Map(current)
            for (const row of linked) next.set(row.id, row)
            return next
          })
        } catch {
          setGeneralError('Seçili soruların bilgisi yüklenemedi.')
        }
      }

      setLoading(false)
    })
  }, [examId])

  const filteredTopics = useMemo(
    () =>
      bank.subjectId
        ? topics.filter((topic) => topic.subject_id === bank.subjectId)
        : topics,
    [topics, bank.subjectId],
  )

  useEffect(() => {
    if (
      values.examMode !== 'scheduled' ||
      !values.scheduledDate ||
      !values.scheduledTime
    ) {
      setSchedulePreview(null)
      return
    }

    let cancelled = false
    const timer = window.setTimeout(async () => {
      try {
        const startIso = await istanbulLocalToTimestamptz(
          values.scheduledDate,
          values.scheduledTime,
        )
        if (cancelled) return

        const start = new Date(startIso)
        let results: Date

        if (
          values.resultsPublishMode === 'custom' &&
          values.resultsPublishDate &&
          values.resultsPublishTime
        ) {
          const resultsIso = await istanbulLocalToTimestamptz(
            values.resultsPublishDate,
            values.resultsPublishTime,
          )
          if (cancelled) return
          results = new Date(resultsIso)
        } else {
          results = new Date(
            start.getTime() +
              values.durationMinutes * 60_000 +
              values.resultsDelayMinutes * 60_000,
          )
        }

        setSchedulePreview({
          lobby: new Date(
            start.getTime() - values.lobbyOffsetMinutes * 60_000,
          ),
          start,
          lateEntry: new Date(
            start.getTime() + values.lateEntryMinutes * 60_000,
          ),
          end: new Date(start.getTime() + values.durationMinutes * 60_000),
          results,
        })
      } catch {
        if (!cancelled) setSchedulePreview(null)
      }
    }, 400)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [
    values.durationMinutes,
    values.examMode,
    values.lateEntryMinutes,
    values.lobbyOffsetMinutes,
    values.resultsDelayMinutes,
    values.resultsPublishDate,
    values.resultsPublishMode,
    values.resultsPublishTime,
    values.scheduledDate,
    values.scheduledTime,
  ])

  const selectedQuestions = useMemo(() => {
    return selectedIds
      .map((id) => selectedCache.get(id))
      .filter((q): q is BankQuestion => Boolean(q))
  }, [selectedCache, selectedIds])

  const distribution = useMemo(() => {
    const counts = new Map<string, number>()
    for (const question of selectedQuestions) {
      counts.set(question.subject_id, (counts.get(question.subject_id) ?? 0) + 1)
    }
    const standard = standardSubjectsOnly(subjects)
    const rows = standard.map((subject) => ({
      id: subject.id,
      name: subject.name,
      count: counts.get(subject.id) ?? 0,
    }))
    const standardIds = new Set(standard.map((subject) => subject.id))
    const outOfScope = [...counts.entries()]
      .filter(([id]) => !standardIds.has(id))
      .reduce((sum, [, count]) => sum + count, 0)
    return { rows, outOfScope, total: selectedQuestions.length }
  }, [selectedQuestions, subjects])

  const getPublishProblems = useCallback((): string[] => {
    const problems: string[] = []
    if (!values.title.trim()) problems.push('Deneme başlığı boş')
    if (selectedIds.length === 0) problems.push('Denemede en az bir soru olmalı')
    if (selectedQuestions.length < selectedIds.length) {
      problems.push('Bazı seçili soruların bilgisi yüklenemedi')
    }
    if (distribution.outOfScope > 0) {
      problems.push(
        `${distribution.outOfScope} sorunun dersi standart dersler kapsamı dışında`,
      )
    }
    if (!values.durationMinutes || values.durationMinutes <= 0) {
      problems.push('Süre sıfırdan büyük olmalı')
    }
    if (values.examMode === 'scheduled' && schedulePreview) {
      if (schedulePreview.start.getTime() <= Date.now() && !hasAttempts) {
        problems.push('Başlangıç zamanı geçmişte')
      }
      if (schedulePreview.results.getTime() < schedulePreview.end.getTime()) {
        problems.push('Sonuç yayın zamanı sınav bitişinden önce olamaz')
      }
    }
    return problems
  }, [distribution.outOfScope, hasAttempts, schedulePreview, selectedIds.length, selectedQuestions.length, values.durationMinutes, values.examMode, values.title])

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])

  // Clock for time-based UI (published? still running?), refreshed every 15 s
  // so render itself stays pure.
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(timer)
  }, [])

  const resultsAlreadyPublished = useMemo(() => {
    if (!loadedResultsPublishAt) return false
    return new Date(loadedResultsPublishAt).getTime() <= now
  }, [loadedResultsPublishAt, now])

  // Results can only be published once nobody can still be answering.
  const examStillRunning = Boolean(schedulePreview && schedulePreview.end.getTime() > now)

  const fillCustomResultsFromPreview = () => {
    if (!schedulePreview) return
    const parsed = parseIstanbulDateTime(schedulePreview.results.toISOString())
    setValues((current) => ({
      ...current,
      resultsPublishMode: 'custom',
      resultsPublishDate: parsed.date,
      resultsPublishTime: parsed.time,
    }))
  }

  const handlePublishResultsNow = async () => {
    if (!examId) return
    const confirmed = await confirm({
      title: 'Sonuçlar hemen yayınlansın mı?',
      message: 'Tüm katılımcılar sonuçlarını ve sıralamayı hemen görebilecek. Bu işlem geri alınamaz.',
      confirmLabel: 'Sonuçları yayınla',
      tone: 'danger',
    })
    if (!confirmed) return

    setGeneralError(null)
    setSuccess(null)
    setPublishingResults(true)

    try {
      const publishedAt = await adminPublishExamResults(examId)
      setLoadedResultsPublishAt(publishedAt)
      const parsed = parseIstanbulDateTime(publishedAt)
      setValues((current) => ({
        ...current,
        resultsPublishMode: 'custom',
        resultsPublishDate: parsed.date,
        resultsPublishTime: parsed.time,
      }))
      setSuccess('Sonuçlar yayınlandı.')
    } catch (err) {
      const normalized =
        err instanceof Error
          ? err
          : err &&
              typeof err === 'object' &&
              'message' in err &&
              typeof (err as { message: unknown }).message === 'string'
            ? ({ message: (err as { message: string }).message } as Error)
            : null
      setGeneralError(getAdminErrorMessage(normalized))
    } finally {
      setPublishingResults(false)
    }
  }

  const toggleQuestion = (question: BankQuestion) => {
    const questionId = question.id
    setSelectedCache((current) => new Map(current).set(questionId, question))
    setSelectedIds((current) =>
      current.includes(questionId)
        ? current.filter((id) => id !== questionId)
        : [...current, questionId],
    )
  }

  const removeQuestion = (questionId: string) => {
    setSelectedIds((current) => current.filter((id) => id !== questionId))
  }

  const moveQuestion = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= selectedIds.length) return

    setSelectedIds((current) => {
      const next = [...current]
      const temp = next[index]
      next[index] = next[target]
      next[target] = temp
      return next
    })
  }

  const saveExam = useCallback(async () => {
    setGeneralError(null)
    setSuccess(null)
    setSubmitAttempted(true)

    const errors = validateExamForm(values, selectedIds)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSaving(true)

    let scheduledStartAt: string | null = null
    let resultsPublishAt: string | null = null
    if (values.examMode === 'scheduled') {
      try {
        scheduledStartAt = await istanbulLocalToTimestamptz(
          values.scheduledDate,
          values.scheduledTime,
        )
        if (values.resultsPublishMode === 'custom') {
          resultsPublishAt = await istanbulLocalToTimestamptz(
            values.resultsPublishDate,
            values.resultsPublishTime,
          )
        }
      } catch {
        setSaving(false)
        setGeneralError('Geçersiz sınav veya sonuç tarihi/saati.')
        return
      }
    }

    const useCustomResults =
      values.examMode === 'scheduled' && values.resultsPublishMode === 'custom'

    const examPayload = {
      title: values.title.trim(),
      description: values.description.trim() || null,
      duration_minutes: values.durationMinutes,
      is_active: values.isActive,
      exam_mode: values.examMode,
      scheduled_start_at:
        values.examMode === 'scheduled' ? scheduledStartAt : null,
      lobby_offset_minutes: values.lobbyOffsetMinutes,
      late_entry_minutes: values.lateEntryMinutes,
      results_delay_minutes: values.resultsDelayMinutes,
      results_publish_at_override: useCustomResults,
      ...(useCustomResults ? { results_publish_at: resultsPublishAt } : {}),
    }

    const publishProblems = values.isActive ? getPublishProblems() : []
    if (publishProblems.length > 0) {
      setSaving(false)
      setGeneralError(`Yayımlanamaz: ${publishProblems.join(' • ')}`)
      return
    }

    // One database transaction: exam fields and question links are saved
    // together or not at all.
    const { data: savedId, error: saveError } = await supabase.rpc(
      'admin_save_exam',
      {
        p_exam_id: examId ?? null,
        p_exam: examPayload,
        p_question_ids: selectedIds,
      },
    )

    setSaving(false)

    if (saveError || !savedId) {
      setGeneralError(getAdminErrorMessage(saveError))
      return
    }

    const targetExamId = savedId as string

    setSuccess('Deneme kaydedildi.')
    setSubmitAttempted(false)
    setFieldErrors({})

    if (useCustomResults && resultsPublishAt) {
      setLoadedResultsPublishAt(resultsPublishAt)
    } else if (values.examMode === 'scheduled' && schedulePreview) {
      setLoadedResultsPublishAt(schedulePreview.results.toISOString())
    }

    if (!isEditing) {
      navigate(routes.yonetimDenemeDuzenle(targetExamId), { replace: true })
    }
  }, [examId, getPublishProblems, isEditing, navigate, schedulePreview, selectedIds, values])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 's') {
        event.preventDefault()
        if (!saving) saveExam()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [saveExam, saving])

  if (loading) {
    return <PageLoading label="Deneme yükleniyor…" />
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            {isEditing ? 'Denemeyi Düzenle' : 'Yeni Deneme'}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Soru bankasından soru seçerek deneme oluşturun.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={saveExam}
          className={`shrink-0 ${primaryButton}`}
        >
          {saving ? 'Kaydediliyor…' : 'Kaydet'}
        </button>
      </div>

      {generalError && (
        <p className="mb-5 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {generalError}
        </p>
      )}
      {success && (
        <p className="mb-5 rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
          {success}
        </p>
      )}

      <section className={`${sectionClass} space-y-4`}>
        <h2 className={sectionTitleClass}>Deneme bilgileri</h2>
        <div>
          <label htmlFor="title" className={labelClass}>
            Deneme adı
          </label>
          <input
            id="title"
            value={values.title}
            onChange={(e) => setValues((c) => ({ ...c, title: e.target.value }))}
            className={inputClass}
            placeholder="Örn. HMGSlab Deneme 1"
          />
          {submitAttempted && fieldErrors.title && (
            <p className={fieldErrorClass}>{fieldErrors.title}</p>
          )}
        </div>

        <div>
          <label htmlFor="description" className={labelClass}>
            Açıklama
          </label>
          <textarea
            id="description"
            rows={2}
            value={values.description}
            onChange={(e) =>
              setValues((c) => ({ ...c, description: e.target.value }))
            }
            className={inputClass}
            placeholder="İsteğe bağlı"
          />
        </div>

        {hasAttempts ? (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Bu sınav başladı: süre, tür, takvim ve sorular artık değiştirilemez.
            Başlık, açıklama ve sonuç yayımlama ayarları düzenlenebilir.
          </p>
        ) : values.isActive ? (
          <p className="rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-600">
            Yayındaki sınavın içeriği sabitlenmiştir. Soruları değiştirip
            kaydederseniz sınav yeniden doğrulanır ve sabitlenir.
          </p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="duration" className={labelClass}>
              Süre (dakika)
            </label>
            <input
              id="duration"
              type="number"
              min={1}
              value={values.durationMinutes}
              disabled={hasAttempts}
              onChange={(e) =>
                setValues((c) => ({
                  ...c,
                  durationMinutes: Number(e.target.value),
                }))
              }
              className={inputClass}
            />
            {submitAttempted && fieldErrors.durationMinutes && (
              <p className={fieldErrorClass}>{fieldErrors.durationMinutes}</p>
            )}
          </div>

          <div className="flex items-end gap-6 pb-2 text-sm text-gray-600">
            <span>Durum</span>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="examStatus"
                checked={values.isActive}
                onChange={() => setValues((c) => ({ ...c, isActive: true }))}
              />
              Yayında
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="examStatus"
                checked={!values.isActive}
                onChange={() => setValues((c) => ({ ...c, isActive: false }))}
              />
              Taslak
            </label>
          </div>
        </div>

        <div>
          <span className={labelClass}>Deneme türü</span>
          <div className="mt-2 flex flex-wrap gap-6 text-sm text-gray-600">
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="examMode"
                checked={values.examMode === 'practice'}
                onChange={() =>
                  setValues((c) => ({ ...c, examMode: 'practice' }))
                }
              />
              Serbest deneme
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="examMode"
                checked={values.examMode === 'scheduled'}
                onChange={() =>
                  setValues((c) => ({ ...c, examMode: 'scheduled' }))
                }
              />
              Canlı sınav (planlı)
            </label>
          </div>
        </div>

        {values.examMode === 'scheduled' && (
          <div className="space-y-4 rounded-lg border border-gray-100 bg-gray-50 p-4">
            <h2 className="text-sm font-medium text-gray-900">
              Canlı sınav takvimi
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="scheduledDate" className={labelClass}>
                  Sınav tarihi
                </label>
                <input
                  id="scheduledDate"
                  type="date"
                  value={values.scheduledDate}
                  onChange={(e) =>
                    setValues((c) => ({ ...c, scheduledDate: e.target.value }))
                  }
                  className={inputClass}
                />
                {submitAttempted && fieldErrors.scheduledDate && (
                  <p className={fieldErrorClass}>{fieldErrors.scheduledDate}</p>
                )}
              </div>
              <div>
                <label htmlFor="scheduledTime" className={labelClass}>
                  Başlangıç saati (İstanbul)
                </label>
                <input
                  id="scheduledTime"
                  type="time"
                  value={values.scheduledTime}
                  onChange={(e) =>
                    setValues((c) => ({ ...c, scheduledTime: e.target.value }))
                  }
                  className={inputClass}
                />
                {submitAttempted && fieldErrors.scheduledTime && (
                  <p className={fieldErrorClass}>{fieldErrors.scheduledTime}</p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="lobbyOffset" className={labelClass}>
                  Lobi açılışı (dk önce)
                </label>
                <input
                  id="lobbyOffset"
                  type="number"
                  min={1}
                  value={values.lobbyOffsetMinutes}
                  onChange={(e) =>
                    setValues((c) => ({
                      ...c,
                      lobbyOffsetMinutes: Number(e.target.value),
                    }))
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="lateEntry" className={labelClass}>
                  Geç giriş (dk)
                </label>
                <input
                  id="lateEntry"
                  type="number"
                  min={0}
                  value={values.lateEntryMinutes}
                  onChange={(e) =>
                    setValues((c) => ({
                      ...c,
                      lateEntryMinutes: Number(e.target.value),
                    }))
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="resultsDelay" className={labelClass}>
                  Sonuç gecikmesi (dk)
                </label>
                <input
                  id="resultsDelay"
                  type="number"
                  min={0}
                  disabled={values.resultsPublishMode === 'custom'}
                  value={values.resultsDelayMinutes}
                  onChange={(e) =>
                    setValues((c) => ({
                      ...c,
                      resultsDelayMinutes: Number(e.target.value),
                      resultsPublishMode: 'delay',
                    }))
                  }
                  className={inputClass}
                />
                {submitAttempted && fieldErrors.resultsDelayMinutes && (
                  <p className={fieldErrorClass}>{fieldErrors.resultsDelayMinutes}</p>
                )}
              </div>
            </div>

            <div>
              <span className={labelClass}>Sonuç açıklama zamanı</span>
              <div className="mt-2 flex flex-wrap gap-6 text-sm text-gray-600">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="resultsPublishMode"
                    checked={values.resultsPublishMode === 'delay'}
                    onChange={() =>
                      setValues((c) => ({
                        ...c,
                        resultsPublishMode: 'delay' as ResultsPublishMode,
                      }))
                    }
                  />
                  Sınav bitişinden sonra (otomatik)
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="resultsPublishMode"
                    checked={values.resultsPublishMode === 'custom'}
                    onChange={() => {
                      if (schedulePreview) {
                        fillCustomResultsFromPreview()
                      } else {
                        setValues((c) => ({
                          ...c,
                          resultsPublishMode: 'custom',
                        }))
                      }
                    }}
                  />
                  Belirli tarih ve saat
                </label>
              </div>
            </div>

            {values.resultsPublishMode === 'custom' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="resultsPublishDate" className={labelClass}>
                    Sonuç tarihi
                  </label>
                  <input
                    id="resultsPublishDate"
                    type="date"
                    value={values.resultsPublishDate}
                    onChange={(e) =>
                      setValues((c) => ({
                        ...c,
                        resultsPublishDate: e.target.value,
                        resultsPublishMode: 'custom',
                      }))
                    }
                    className={inputClass}
                  />
                  {submitAttempted && fieldErrors.resultsPublishDate && (
                    <p className={fieldErrorClass}>
                      {fieldErrors.resultsPublishDate}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="resultsPublishTime" className={labelClass}>
                    Sonuç saati (İstanbul)
                  </label>
                  <input
                    id="resultsPublishTime"
                    type="time"
                    value={values.resultsPublishTime}
                    onChange={(e) =>
                      setValues((c) => ({
                        ...c,
                        resultsPublishTime: e.target.value,
                        resultsPublishMode: 'custom',
                      }))
                    }
                    className={inputClass}
                  />
                  {submitAttempted && fieldErrors.resultsPublishTime && (
                    <p className={fieldErrorClass}>
                      {fieldErrors.resultsPublishTime}
                    </p>
                  )}
                </div>
              </div>
            )}

            {isEditing && (
              <div className="flex flex-wrap items-center gap-3 border-t border-gray-200 pt-4">
                {resultsAlreadyPublished ? (
                  <p className="text-sm text-green-800">
                    Sonuçlar yayınlandı
                    {loadedResultsPublishAt
                      ? ` · ${formatIstanbulDateTimeShort(loadedResultsPublishAt)}`
                      : ''}
                  </p>
                ) : (
                  <button
                    type="button"
                    disabled={publishingResults || saving || examStillRunning}
                    onClick={handlePublishResultsNow}
                    className="rounded-md border border-amber-600 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                  >
                    {publishingResults
                      ? 'Yayınlanıyor…'
                      : 'Sonuçları şimdi yayınla'}
                  </button>
                )}
                {!resultsAlreadyPublished && (
                  <p className="text-xs text-gray-500">
                    {examStillRunning
                      ? 'Sınav bitmeden sonuçlar yayınlanamaz.'
                      : 'Bekleme süresini atlayıp sonuçları anında açar.'}
                  </p>
                )}
              </div>
            )}

            {schedulePreview && (
              <dl className="grid gap-2 text-sm text-gray-700 sm:grid-cols-2">
                <div>
                  <dt className="text-gray-500">Giriş alanı</dt>
                  <dd>{formatIstanbulDateTimeShort(schedulePreview.lobby)}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Sınav başlangıcı</dt>
                  <dd>{formatIstanbulDateTimeShort(schedulePreview.start)}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Son giriş</dt>
                  <dd>{formatIstanbulDateTimeShort(schedulePreview.lateEntry)}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Sınav bitişi</dt>
                  <dd>{formatIstanbulDateTimeShort(schedulePreview.end)}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-gray-500">Sonuç açıklama</dt>
                  <dd>{formatIstanbulDateTimeShort(schedulePreview.results)}</dd>
                </div>
              </dl>
            )}
          </div>
        )}
      </section>

      <section className={sectionClass}>
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className={sectionTitleClass}>
            Seçili sorular ({selectedIds.length})
          </h2>
          {submitAttempted && fieldErrors.questions && (
            <p className={fieldErrorClass}>{fieldErrors.questions}</p>
          )}
        </div>

        {distribution.total > 0 && (
          <div className="mb-5 rounded-lg border border-gray-100 bg-gray-50 p-4">
            <p className="text-sm font-medium text-gray-900">
              Ders dağılımı · toplam {distribution.total} soru
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Bilgi amaçlıdır; ders başına zorunlu bir ağırlık yoktur.
            </p>
            <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
              {distribution.rows.map((row) => (
                <li key={row.id} className={row.count === 0 ? 'text-gray-400' : 'text-gray-800'}>
                  <div className="flex justify-between gap-3">
                    <span className="truncate">{row.name}</span>
                    <span className="tabular-nums">{row.count}</span>
                  </div>
                  <div className="mt-1 h-1 rounded-full bg-gray-200">
                    <div
                      className="h-full rounded-full bg-blue-500"
                      style={{ width: `${distribution.total ? (row.count / distribution.total) * 100 : 0}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
            {distribution.outOfScope > 0 && (
              <p className="mt-3 text-sm text-amber-700">
                Kapsam dışı derslere bağlı {distribution.outOfScope} soru var;
                bunlar sınıflandırılmadan yayımlanamaz.
              </p>
            )}
          </div>
        )}

        {selectedQuestions.length === 0 ? (
          <p className="text-sm text-gray-500">
            Henüz soru eklenmedi. Aşağıdan soru bankasına göz atın.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-100">
            {selectedQuestions.map((question, index) => (
              <li
                key={question.id}
                className="flex items-start gap-3 px-3 py-3 text-sm hover:bg-gray-50/70"
              >
                <span className="mt-0.5 w-6 shrink-0 text-gray-400">{index + 1}.</span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-gray-900">
                    {question.question_text}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    {question.subjects?.name ?? '—'} ·{' '}
                    {question.topics?.name ?? '—'} ·{' '}
                    {difficultyLabels[question.difficulty]}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveQuestion(index, -1)}
                    className="rounded-md border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-gray-600 transition hover:border-gray-300 hover:text-gray-900 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Yukarı taşı"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={index === selectedQuestions.length - 1}
                    onClick={() => moveQuestion(index, 1)}
                    className="rounded-md border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-gray-600 transition hover:border-gray-300 hover:text-gray-900 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Aşağı taşı"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => removeQuestion(question.id)}
                    className="rounded-md border border-red-100 bg-white px-2 py-1 text-xs font-medium text-red-600 transition hover:border-red-200 hover:bg-red-50"
                  >
                    Kaldır
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={sectionClass}>
        <h2 className={`mb-4 ${sectionTitleClass}`}>Soru bankası</h2>

        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="search"
            placeholder="Ara…"
            value={bank.search}
            onChange={(e) => bank.setSearch(e.target.value)}
            className={filterClass}
          />
          <select
            value={bank.subjectId}
            onChange={(e) => bank.setSubjectId(e.target.value)}
            className={filterClass}
          >
            <option value="">Tüm dersler</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subjectOptionLabel(subject)}
              </option>
            ))}
          </select>
          <select
            value={bank.topicId}
            onChange={(e) => bank.setTopicId(e.target.value)}
            className={filterClass}
          >
            <option value="">Tüm konular</option>
            {filteredTopics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.name}
              </option>
            ))}
          </select>
          <select
            value={bank.difficulty}
            onChange={(e) => bank.setDifficulty(e.target.value)}
            className={filterClass}
          >
            <option value="">Tüm zorluklar</option>
            {Object.entries(difficultyLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <QuestionListStatus state={bank} />

        {bank.loading && bank.rows.length === 0 ? (
          <p className="text-sm text-gray-500">Yükleniyor…</p>
        ) : bank.failed ? null : bank.rows.length === 0 ? (
          <p className="text-sm text-gray-500">Bu filtrelerle eşleşen soru bulunamadı.</p>
        ) : (
          <ul
            className={`divide-y divide-gray-100 rounded-lg border border-gray-100 transition-opacity ${bank.loading ? 'opacity-60' : ''}`}
          >
            {bank.rows.map((question) => {
              const isSelected = selectedSet.has(question.id)
              return (
                <li
                  key={question.id}
                  className="flex items-start justify-between gap-4 px-3 py-3 text-sm hover:bg-gray-50/70"
                >
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-gray-900">
                      {question.question_text}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {question.subjects?.name ?? '—'} ·{' '}
                      {question.topics?.name ?? '—'} ·{' '}
                      {difficultyLabels[question.difficulty]}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleQuestion(question)}
                    className={`shrink-0 rounded-md border px-3 py-1 text-xs font-medium transition ${
                      isSelected
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        : 'border-gray-200 bg-white text-gray-700 hover:border-blue-300 hover:text-blue-700'
                    }`}
                  >
                    {isSelected ? '✓ Eklendi' : '+ Ekle'}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <QuestionPager state={bank} />
      </section>

      <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white/95 px-5 py-3 shadow-lg backdrop-blur">
        <button
          type="button"
          disabled={saving}
          onClick={saveExam}
          className={primaryButton}
        >
          {saving ? 'Kaydediliyor…' : 'Kaydet'}
        </button>
        <Link
          to={routes.yonetimDenemeler}
          className={backLink}
        >
          Listeye dön
        </Link>
        <span className="ml-auto hidden text-xs text-gray-400 sm:inline">
          ⌘S / Ctrl+S ile kaydet
        </span>
      </div>
    </div>
  )
}
