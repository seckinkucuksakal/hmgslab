import { useEffect, useRef } from 'react'
import { formatTry } from '../lib/credits'
import { primaryButton } from '../lib/ui'

type PaymentResultViewProps = {
  kind: 'verifying' | 'paid'
  title: string
  priceKurus: number
  orderId: string
  onClose: () => void
}

/**
 * After PayTR's form: a spinner while the server confirms the payment, then
 * the ring turns into a green circle and a check mark draws itself.
 * Animations live in index.css (payment-*) and respect reduced motion.
 */
export function PaymentResultView({ kind, title, priceKurus, orderId, onClose }: PaymentResultViewProps) {
  const paid = kind === 'paid'
  const doneRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (paid) doneRef.current?.focus()
  }, [paid])

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-gray-900/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-result-title"
      aria-describedby="payment-result-detail"
    >
      <div className="w-full max-w-sm overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col items-center px-6 pb-6 pt-9 text-center">
          <div className="relative h-20 w-20" aria-hidden>
            {paid ? (
              <svg viewBox="0 0 80 80" className="payment-pop h-20 w-20">
                <circle cx="40" cy="40" r="38" className="fill-emerald-500" />
                <path
                  d="M24 41.5 35 52 57 29"
                  fill="none"
                  stroke="white"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="payment-check"
                />
              </svg>
            ) : (
              <svg viewBox="0 0 80 80" className="h-20 w-20">
                <circle cx="40" cy="40" r="34" fill="none" strokeWidth="6" className="stroke-gray-100 dark:stroke-slate-800" />
                <circle
                  cx="40"
                  cy="40"
                  r="34"
                  fill="none"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray="60 214"
                  className="payment-spin stroke-blue-600 dark:stroke-blue-400"
                />
              </svg>
            )}
          </div>

          <div role="status" aria-live="polite" className="mt-5">
            <h2
              id="payment-result-title"
              className={`text-lg font-semibold text-gray-900 dark:text-slate-100 ${paid ? 'payment-fade-up' : ''}`}
            >
              {paid ? 'Ödeme başarılı' : 'Ödeme doğrulanıyor'}
            </h2>
            <p
              id="payment-result-detail"
              className={`mt-1 text-sm text-gray-500 dark:text-slate-400 ${paid ? 'payment-fade-up payment-delay-1' : ''}`}
            >
              {paid ? `${title} için kaydın tamamlandı.` : 'Birkaç saniye sürebilir, pencereyi kapatma.'}
            </p>
          </div>

          {paid && (
            <dl className="payment-fade-up payment-delay-2 mt-6 w-full divide-y divide-gray-100 rounded-lg border border-gray-200 text-sm dark:divide-slate-800 dark:border-slate-800">
              <div className="flex justify-between gap-4 px-4 py-2.5">
                <dt className="text-gray-500 dark:text-slate-400">Tutar</dt>
                <dd className="font-semibold tabular-nums text-gray-900 dark:text-slate-100">{formatTry(priceKurus)}</dd>
              </div>
              <div className="flex justify-between gap-4 px-4 py-2.5">
                <dt className="text-gray-500 dark:text-slate-400">Sipariş no</dt>
                <dd className="font-mono text-xs leading-5 text-gray-700 dark:text-slate-300">
                  {orderId.replaceAll('-', '').slice(0, 12).toUpperCase()}
                </dd>
              </div>
            </dl>
          )}
        </div>

        {paid && (
          <div className="payment-fade-up payment-delay-2 border-t border-gray-100 bg-gray-50 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/40">
            <button ref={doneRef} type="button" onClick={onClose} className={`${primaryButton} w-full`}>
              Tamam
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
