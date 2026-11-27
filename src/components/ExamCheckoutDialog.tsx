import { useEffect, useRef, useState } from 'react'
import { formatTry } from '../lib/credits'
import { formatIstanbulDateTimeShort } from '../lib/istanbul-time'
import { primaryButton } from '../lib/ui'

/**
 * Payment provider goes here: when PAYMENTS_ENABLED, "Ödemeye geç" should call
 * createExamOrder(examId) and hand the order id to the provider's checkout;
 * the provider's webhook fulfils the order, which also enrolls the user.
 */
const PAYMENTS_ENABLED = false

type ExamCheckoutDialogProps = {
  title: string
  scheduledStartAt: string | null
  questionCount: number
  durationMinutes: number
  priceKurus: number
  onClose: () => void
}

/** Per-exam purchase summary (site-styled; never the browser's own dialog). */
export function ExamCheckoutDialog({
  title,
  scheduledStartAt,
  questionCount,
  durationMinutes,
  priceKurus,
  onClose,
}: ExamCheckoutDialogProps) {
  const [notice, setNotice] = useState(false)
  const payRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null
    payRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      previouslyFocused?.focus?.()
    }
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-gray-900/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exam-checkout-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="px-6 pb-5 pt-6">
          <h2
            id="exam-checkout-title"
            className="text-lg font-semibold text-gray-900 dark:text-slate-100"
          >
            {title}
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">
            {scheduledStartAt ? `${formatIstanbulDateTimeShort(scheduledStartAt)} · ` : ''}
            {questionCount} soru · {durationMinutes} dk
          </p>

          <div className="mt-5 flex items-baseline justify-between border-t border-gray-100 pt-4 dark:border-slate-800">
            <span className="text-sm text-gray-600 dark:text-slate-400">Ücret</span>
            <span className="text-xl font-semibold tabular-nums text-gray-900 dark:text-slate-100">
              {formatTry(priceKurus)}
            </span>
          </div>

          {scheduledStartAt && (
            <p className="mt-3 text-xs text-gray-500 dark:text-slate-400">
              Sınav başladıktan sonra 10 dakika içinde girmezsen hakkın yanar.
            </p>
          )}

          {notice && (
            <p
              role="status"
              className="mt-4 rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Online ödeme henüz açık değil.
            </p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-gray-100 bg-gray-50 px-6 py-4 sm:flex-row sm:justify-end dark:border-slate-800 dark:bg-slate-950/40">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Vazgeç
          </button>
          <button
            ref={payRef}
            type="button"
            onClick={() => {
              if (!PAYMENTS_ENABLED) setNotice(true)
            }}
            className={primaryButton}
          >
            Ödemeye geç
          </button>
        </div>
      </div>
    </div>
  )
}
