import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { getAdminErrorMessage } from '../../lib/admin-errors'
import { routes } from '../../lib/routes'
import { primaryButton } from '../../lib/ui'
import { useConfirm } from '../../hooks/useConfirm'
import {
  AdminChips,
  AdminEmpty,
  AdminError,
  AdminPageHeader,
  AdminStat,
  AdminStats,
  StatusDot,
  adminGhostButton,
  type DotTone,
} from '../../components/admin/AdminUI'

type ExamRow = {
  id: string
  title: string
  duration_minutes: number
  is_active: boolean
  updated_at: string
  created_at: string
  exam_mode: 'practice' | 'scheduled'
  scheduled_start_at: string | null
  scheduled_end_at: string | null
  results_publish_at: string | null
  exam_questions: { count: number }[]
}

type Stage = 'draft' | 'practice' | 'upcoming' | 'running' | 'pending' | 'done'

const stageLabel: Record<Stage, string> = {
  draft: 'Taslak',
  practice: 'Yayında',
  upcoming: 'Yaklaşan',
  running: 'Devam ediyor',
  pending: 'Sonuç bekliyor',
  done: 'Bitti',
}
const stageTone: Record<Stage, DotTone> = {
  draft: 'gray',
  practice: 'green',
  upcoming: 'blue',
  running: 'green',
  pending: 'amber',
  done: 'gray',
}

type Filter = 'all' | 'scheduled' | 'practice' | 'draft'
type Sort = 'newest' | 'oldest' | 'title'

const sortLabels: Record<Sort, string> = {
  newest: 'En yeni önce',
  oldest: 'En eski önce',
  title: 'Ada göre (A–Z)',
}

/**
 * The date an exam is "about": a live exam's start time, otherwise when it was
 * created. Publishing / unpublishing never moves an exam in the list.
 */
const examDate = (exam: { exam_mode: string; scheduled_start_at: string | null; created_at: string }) =>
  Date.parse(exam.exam_mode === 'scheduled' && exam.scheduled_start_at ? exam.scheduled_start_at : exam.created_at)

const dateFormatter = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

function stageOf(exam: ExamRow, now: number): Stage {
  if (!exam.is_active) return 'draft'
  if (exam.exam_mode === 'practice') return 'practice'
  const start = exam.scheduled_start_at ? Date.parse(exam.scheduled_start_at) : 0
  const end = exam.scheduled_end_at ? Date.parse(exam.scheduled_end_at) : 0
  const results = exam.results_publish_at ? Date.parse(exam.results_publish_at) : 0
  if (now >= results) return 'done'
  if (now < start) return 'upcoming'
  if (now < end) return 'running'
  return 'pending'
}

const questionCount = (exam: ExamRow) => exam.exam_questions[0]?.count ?? 0

export function AdminExamsPage() {
  const navigate = useNavigate()
  const confirm = useConfirm()
  const [exams, setExams] = useState<ExamRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<Sort>('newest')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let cancelled = false
    supabase
      .from('exams')
      .select(
        'id, title, duration_minutes, is_active, updated_at, created_at, exam_mode, scheduled_start_at, scheduled_end_at, results_publish_at, exam_questions(count)',
      )
      .order('created_at', { ascending: false })
      .then(({ data, error: fetchError }) => {
        if (cancelled) return
        if (fetchError) {
          setError(getAdminErrorMessage(fetchError))
        } else {
          setError(null)
          setExams(
            (data ?? []).map((row) => ({
              ...row,
              exam_questions: Array.isArray(row.exam_questions) ? row.exam_questions : [row.exam_questions],
            })) as ExamRow[],
          )
          setNow(Date.now())
        }
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const stages = useMemo(() => new Map(exams.map((e) => [e.id, stageOf(e, now)])), [exams, now])
  const counts = useMemo(
    () => ({
      all: exams.length,
      scheduled: exams.filter((e) => e.is_active && e.exam_mode === 'scheduled').length,
      practice: exams.filter((e) => e.is_active && e.exam_mode === 'practice').length,
      draft: exams.filter((e) => !e.is_active).length,
      upcoming: exams.filter((e) => stages.get(e.id) === 'upcoming').length,
    }),
    [exams, stages],
  )
  const visible = exams
    .filter((e) =>
      filter === 'all' ? true : filter === 'draft' ? !e.is_active : e.is_active && e.exam_mode === filter,
    )
    .sort((a, b) =>
      sort === 'title'
        ? a.title.localeCompare(b.title, 'tr')
        : sort === 'oldest'
          ? examDate(a) - examDate(b)
          : examDate(b) - examDate(a),
    )

  const handleToggleActive = async (exam: ExamRow) => {
    if (busyId) return
    const publishing = !exam.is_active
    const live = exam.exam_mode === 'scheduled'
    const ok = await confirm(
      publishing
        ? {
            title: 'Deneme yayımlansın mı?',
            message: (
              <>
                <span className="font-medium text-gray-900">{exam.title}</span>
                {live
                  ? ' kullanıcılara görünür ve kayıt açılır. Yayımlanınca sorular dondurulur; sınav başladıktan sonra süre ve tarih değiştirilemez.'
                  : ' kullanıcılara görünür. Yayımlanınca sorular dondurulur.'}
              </>
            ),
            details: [
              { label: 'Soru', value: questionCount(exam) },
              { label: 'Süre', value: `${exam.duration_minutes} dk` },
            ],
            confirmLabel: 'Yayımla',
          }
        : {
            title: 'Yayından kaldırılsın mı?',
            message: (
              <>
                <span className="font-medium text-gray-900">{exam.title}</span>
                {' artık kullanıcılara görünmez ve yeni kayıt alınmaz. Mevcut sonuçlar silinmez.'}
              </>
            ),
            confirmLabel: 'Yayından kaldır',
            tone: 'danger',
          },
    )
    if (!ok) return
    setBusyId(exam.id)
    const { error: updateError } = await supabase
      .from('exams')
      .update({ is_active: !exam.is_active })
      .eq('id', exam.id)
    setBusyId(null)
    if (updateError) {
      setError(getAdminErrorMessage(updateError))
      return
    }
    setReloadKey((key) => key + 1)
  }

  const handleDelete = async (exam: ExamRow) => {
    if (busyId) return
    const ok = await confirm({
      title: 'Deneme kalıcı olarak silinsin mi?',
      message: (
        <>
          <span className="font-medium text-gray-900">{exam.title}</span>
          {' silinecek. Bu işlem geri alınamaz. Denemedeki sorular soru bankasında kalır.'}
        </>
      ),
      confirmLabel: 'Kalıcı olarak sil',
      tone: 'danger',
    })
    if (!ok) return
    setBusyId(exam.id)
    const { error: deleteError } = await supabase.rpc('admin_delete_exam', { p_exam_id: exam.id })
    setBusyId(null)
    if (deleteError) {
      setError(getAdminErrorMessage(deleteError))
      return
    }
    setError(null)
    setReloadKey((key) => key + 1)
  }

  return (
    <div>
      <AdminPageHeader
        title="Denemeler"
        description="Canlı ve serbest denemeleri oluşturun, yayımlayın ve yönetin."
        action={
          <Link to={routes.yonetimDenemeYeni} className={primaryButton}>
            Yeni deneme
          </Link>
        }
      />

      {loading ? (
        <div className="mt-6 space-y-2" aria-hidden>
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-lg bg-gray-100" />
          ))}
        </div>
      ) : (
        <>
          <AdminStats>
            <AdminStat label="Toplam deneme" value={counts.all} />
            <AdminStat label="Yaklaşan canlı" value={counts.upcoming} muted />
            <AdminStat label="Serbest (yayında)" value={counts.practice} muted />
            <AdminStat label="Taslak" value={counts.draft} muted />
          </AdminStats>

          {error && (
            <div className="mt-4">
              <AdminError onRetry={() => setReloadKey((key) => key + 1)}>{error}</AdminError>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <AdminChips<Filter>
              label="Deneme filtresi"
              value={filter}
              onChange={setFilter}
              options={[
                { key: 'all', label: 'Tümü', count: counts.all },
                { key: 'scheduled', label: 'Canlı', count: counts.scheduled },
                { key: 'practice', label: 'Serbest', count: counts.practice },
                { key: 'draft', label: 'Taslak', count: counts.draft },
              ]}
            />
            <label className="flex items-center gap-2 text-xs text-gray-500">
              Sırala
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
                className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                {(Object.keys(sortLabels) as Sort[]).map((key) => (
                  <option key={key} value={key}>
                    {sortLabels[key]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {visible.length === 0 ? (
            <div className="mt-3">
              <AdminEmpty>Bu filtrede deneme yok.</AdminEmpty>
            </div>
          ) : (
            <div className="mt-3 overflow-x-auto rounded-xl border border-gray-200 bg-white">
              <table className="w-full min-w-[48rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-xs text-gray-500">
                    <th className="px-4 py-3 font-medium">Deneme</th>
                    <th className="px-4 py-3 font-medium">Tür</th>
                    <th className="px-4 py-3 font-medium">Başlangıç</th>
                    <th className="px-4 py-3 font-medium">Durum</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {visible.map((exam) => {
                    const stage = stages.get(exam.id) ?? 'draft'
                    return (
                      <tr
                        key={exam.id}
                        onClick={() => navigate(routes.yonetimDenemeDuzenle(exam.id))}
                        className="cursor-pointer align-middle hover:bg-gray-50/80"
                      >
                        <td className="max-w-[24rem] px-4 py-3">
                          <div className="truncate font-medium text-gray-900">{exam.title}</div>
                          <div className="text-xs text-gray-500">
                            {questionCount(exam)} soru · {exam.duration_minutes} dk
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                          {exam.exam_mode === 'scheduled' ? 'Canlı' : 'Serbest'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 tabular-nums text-gray-600">
                          {exam.exam_mode === 'scheduled' && exam.scheduled_start_at
                            ? dateFormatter.format(new Date(exam.scheduled_start_at))
                            : <span className="text-gray-300">—</span>}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <StatusDot tone={stageTone[stage]}>{stageLabel[stage]}</StatusDot>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right" onClick={(event) => event.stopPropagation()}>
                          <div className="inline-flex gap-2">
                            <Link to={routes.yonetimDenemeDuzenle(exam.id)} className={`${adminGhostButton} px-2.5 py-1 text-xs`}>
                              Düzenle
                            </Link>
                            <button
                              type="button"
                              disabled={busyId !== null}
                              onClick={() => void handleToggleActive(exam)}
                              className={`${adminGhostButton} px-2.5 py-1 text-xs`}
                            >
                              {busyId === exam.id ? 'Kaydediliyor…' : exam.is_active ? 'Yayından kaldır' : 'Yayımla'}
                            </button>
                            {!exam.is_active && (
                              <button
                                type="button"
                                disabled={busyId !== null}
                                onClick={() => void handleDelete(exam)}
                                className="inline-flex items-center rounded-lg border border-red-100 bg-white px-2.5 py-1 text-xs font-medium text-red-600 transition hover:border-red-200 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                Sil
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}
