import { useCallback, useEffect, useRef, useState } from 'react'
import { formatTry, notifyCreditsChanged } from '../lib/credits'
import { formatIstanbulDateTimeShort } from '../lib/istanbul-time'
import {
  cancelOrder,
  getOrderStatus,
  paytrIframeUrl,
  startPaytrPayment,
  type PaytrResultMessage,
} from '../lib/payments'
import { routes } from '../lib/routes'
import { primaryButton, textLink } from '../lib/ui'
import { PaymentResultView } from './PaymentResultView'

const POLL_MS = 3000
const VERIFY_POLL_MS = 1500
/** The "verifying" spinner shows at least this long, so it never just flickers. */
const MIN_VERIFY_MS = 1400

type ExamCheckoutDialogProps = {
  examId: string
  title: string
  scheduledStartAt: string | null
  questionCount: number
  durationMinutes: number
  priceKurus: number
  onClose: () => void
  /** Called once the server has confirmed the payment (the user is enrolled). */
  onPaid?: () => void
}

type Step =
  | { kind: 'summary' }
  | { kind: 'starting' }
  | { kind: 'paying'; token: string; orderId: string }
  | { kind: 'verifying'; orderId: string }
  | { kind: 'paid'; orderId: string }
  | { kind: 'failed'; orderId: string | null; message: string }

/**
 * Per-exam purchase: summary, then PayTR's hosted card form in an iFrame.
 * The exam is unlocked only when PayTR's server-to-server notification has
 * marked the order paid; this dialog just watches the order's status.
 */
export function ExamCheckoutDialog({
  examId,
  title,
  scheduledStartAt,
  questionCount,
  durationMinutes,
  priceKurus,
  onClose,
  onPaid,
}: ExamCheckoutDialogProps) {
  const [step, setStep] = useState<Step>({ kind: 'summary' })
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [acceptedImmediate, setAcceptedImmediate] = useState(false)
  const consented = acceptedTerms && acceptedImmediate
  const payRef = useRef<HTMLButtonElement>(null)
  const orderId = step.kind === 'paying' || step.kind === 'verifying' ? step.orderId : null
  const verifyingSinceRef = useRef(0)
  const finishingRef = useRef(false)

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

  const begin = async (previousOrderId: string | null = null) => {
    setStep({ kind: 'starting' })
    try {
      if (previousOrderId) await cancelOrder(previousOrderId)
      const { token, order_id } = await startPaytrPayment(examId)
      setStep({ kind: 'paying', token, orderId: order_id })
    } catch (err) {
      setStep({
        kind: 'failed',
        orderId: null,
        message: err instanceof Error ? err.message : 'Ödeme başlatılamadı. Lütfen tekrar deneyin.',
      })
    }
  }

  const startVerifying = useCallback((id: string) => {
    setStep((current) => {
      if (current.kind !== 'paying') return current
      verifyingSinceRef.current = Date.now()
      return { kind: 'verifying', orderId: id }
    })
  }, [])

  const checkStatus = useCallback(async () => {
    if (!orderId || finishingRef.current) return
    const status = await getOrderStatus(orderId).catch(() => null)
    if (status === 'paid') {
      // Always pass through "verifying", then turn into the success tick.
      finishingRef.current = true
      startVerifying(orderId)
      const wait = Math.max(0, MIN_VERIFY_MS - (Date.now() - verifyingSinceRef.current))
      window.setTimeout(() => {
        setStep({ kind: 'paid', orderId })
        notifyCreditsChanged()
        onPaid?.()
      }, wait)
    } else if (status === 'failed') {
      setStep({ kind: 'failed', orderId, message: 'Ödeme tamamlanamadı. Kartından para çekilmedi.' })
    }
  }, [orderId, onPaid, startVerifying])

  // While the card form is open, watch the order; the result page inside the
  // iFrame also pings us so we check right away instead of at the next tick.
  useEffect(() => {
    if (!orderId) return
    const timer = window.setInterval(
      () => void checkStatus(),
      step.kind === 'verifying' ? VERIFY_POLL_MS : POLL_MS,
    )
    const onMessage = (event: MessageEvent<PaytrResultMessage>) => {
      if (event.origin !== window.location.origin || event.data?.type !== 'paytr-result') return
      // PayTR finished on its side: hide the card form and show "verifying"
      // while we wait for the server-to-server confirmation.
      if (event.data.ok) startVerifying(orderId)
      void checkStatus()
    }
    window.addEventListener('message', onMessage)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('message', onMessage)
    }
  }, [orderId, checkStatus, startVerifying, step.kind])

  const paying = step.kind === 'paying'
  const busy = paying || step.kind === 'verifying'

  if (step.kind === 'verifying' || step.kind === 'paid') {
    return (
      <PaymentResultView
        kind={step.kind}
        title={title}
        priceKurus={priceKurus}
        orderId={step.orderId}
        onClose={onClose}
      />
    )
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-gray-900/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exam-checkout-title"
      onClick={busy ? undefined : onClose}
    >
      <div
        className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 ${
          paying ? 'max-w-lg' : 'max-w-md'
        }`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className={paying ? 'border-b border-gray-100 px-6 py-4 dark:border-slate-800' : 'px-6 pb-5 pt-6'}>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 id="exam-checkout-title" className="text-lg font-semibold text-gray-900 dark:text-slate-100">
                {title}
              </h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">
                {scheduledStartAt ? `${formatIstanbulDateTimeShort(scheduledStartAt)} · ` : ''}
                {questionCount} soru · {durationMinutes} dk
              </p>
            </div>
            {paying && (
              <span className="shrink-0 text-lg font-semibold tabular-nums text-gray-900 dark:text-slate-100">
                {formatTry(priceKurus)}
              </span>
            )}
          </div>

          {!paying && (
            <>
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

                <fieldset className="mt-4 space-y-2.5 text-sm text-gray-700 dark:text-slate-300">
                  <legend className="sr-only">Sözleşme onayları</legend>
                  <label className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(event) => setAcceptedTerms(event.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-blue-600"
                    />
                    <span>
                      <a href={routes.onBilgilendirme} target="_blank" rel="noopener noreferrer" className={textLink}>
                        Ön Bilgilendirme Formu
                      </a>
                      {' ve '}
                      <a href={routes.mesafeliSatis} target="_blank" rel="noopener noreferrer" className={textLink}>
                        Mesafeli Satış Sözleşmesi
                      </a>
                      'ni okudum, onaylıyorum.
                    </span>
                  </label>
                  <label className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={acceptedImmediate}
                      onChange={(event) => setAcceptedImmediate(event.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-blue-600"
                    />
                    <span>
                      Hizmetin ödeme onayıyla hemen başlamasını kabul ediyorum; bu nedenle cayma hakkımın
                      bulunmadığını biliyorum (
                      <a href={routes.iptalIade} target="_blank" rel="noopener noreferrer" className={textLink}>
                        İptal ve İade Koşulları
                      </a>
                      ).
                    </span>
                  </label>
                </fieldset>

              {step.kind === 'failed' && (
                <p role="alert" className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
                  {step.message}
                </p>
              )}
            </>
          )}
        </div>

        {paying && (
          <div className="min-h-0 flex-1 overflow-y-auto bg-white">
            <iframe
              title="PayTR güvenli ödeme"
              src={paytrIframeUrl(step.token)}
              allow="payment"
              className="block h-[600px] w-full border-0"
            />
            <p className="border-t border-gray-100 px-6 py-3 text-xs text-gray-500">
              Kart bilgilerin doğrudan PayTR'nin güvenli sayfasına girilir, HMGSlab'e ulaşmaz.
            </p>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-gray-100 bg-gray-50 px-6 py-4 sm:flex-row sm:justify-end dark:border-slate-800 dark:bg-slate-950/40">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {paying ? 'Kapat' : 'Vazgeç'}
              </button>
              {!paying && (
                <button
                  ref={payRef}
                  type="button"
                  disabled={step.kind === 'starting' || !consented}
                  onClick={() => void begin(step.kind === 'failed' ? step.orderId : null)}
                  className={primaryButton}
                >
                  {step.kind === 'starting'
                    ? 'Hazırlanıyor…'
                    : step.kind === 'failed'
                      ? 'Tekrar dene'
                      : 'Ödemeye geç'}
                </button>
              )}
        </div>
      </div>
    </div>
  )
}
