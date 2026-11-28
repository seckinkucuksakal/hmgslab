import type { QuestionSearchState } from '../../hooks/useQuestionSearch'
import { AdminError, adminGhostButton } from './AdminUI'

export function QuestionListStatus({ state }: { state: QuestionSearchState }) {
  if (!state.failed) return null
  return (
    <div className="mt-4">
      <AdminError onRetry={state.reload}>Sorular yüklenemedi. Bağlantınızı kontrol edin.</AdminError>
    </div>
  )
}

export function QuestionPager({ state }: { state: QuestionSearchState }) {
  if (state.failed || state.total === 0) return null

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-gray-500">
      <span className="tabular-nums">
        {state.total.toLocaleString('tr-TR')} soru · Sayfa {state.page + 1} / {state.pageCount}
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={state.page === 0 || state.loading}
          onClick={() => state.setPage(state.page - 1)}
          className={adminGhostButton}
        >
          ← Önceki
        </button>
        <button
          type="button"
          disabled={state.page >= state.pageCount - 1 || state.loading}
          onClick={() => state.setPage(state.page + 1)}
          className={adminGhostButton}
        >
          Sonraki →
        </button>
      </div>
    </div>
  )
}
