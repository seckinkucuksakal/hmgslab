import { useEffect, useRef, useState } from 'react'
import { notifyCreditsChanged } from '../lib/credits'
import { getMyOrder, type MyOrder } from '../lib/payments'
import { PaymentResultView } from './PaymentResultView'

const POLL_MS = 1500
const MIN_VERIFY_MS = 1400
/** Stop waiting after this; the page then falls back to a plain notice. */
const GIVE_UP_MS = 60_000

type PaymentReturnProps = {
  orderId: string
  /** Exam title by id, once the exam list has loaded. */
  examTitle: (examId: string | null) => string
  onPaid: () => void
  /** Order failed, was not found, or confirmation took too long. */
  onUnconfirmed: (reason: 'failed' | 'timeout') => void
  onClose: () => void
}

/**
 * After a 3D Secure flow sent the whole tab away and back: the same window as
 * the in-page checkout. Spinner while the server confirms the order, then the
 * green check.
 */
export function PaymentReturn({ orderId, examTitle, onPaid, onUnconfirmed, onClose }: PaymentReturnProps) {
  const [order, setOrder] = useState<MyOrder | null>(null)
  const [paid, setPaid] = useState(false)
  const startedRef = useRef(0)
  const callbacks = useRef({ onPaid, onUnconfirmed })
  useEffect(() => {
    callbacks.current = { onPaid, onUnconfirmed }
  })

  useEffect(() => {
    let stopped = false
    let timer = 0
    startedRef.current = Date.now()
    const check = async () => {
      const found = await getMyOrder(orderId).catch(() => null)
      if (stopped) return
      if (found) setOrder(found)
      if (found?.status === 'paid') {
        const wait = Math.max(0, MIN_VERIFY_MS - (Date.now() - startedRef.current))
        timer = window.setTimeout(() => {
          if (stopped) return
          setPaid(true)
          notifyCreditsChanged()
          callbacks.current.onPaid()
        }, wait)
        return
      }
      if (found?.status === 'failed' || found?.status === 'canceled') {
        callbacks.current.onUnconfirmed('failed')
        return
      }
      if (Date.now() - startedRef.current > GIVE_UP_MS) {
        callbacks.current.onUnconfirmed('timeout')
        return
      }
      timer = window.setTimeout(() => void check(), POLL_MS)
    }
    void check()
    return () => {
      stopped = true
      window.clearTimeout(timer)
    }
  }, [orderId])

  return (
    <PaymentResultView
      kind={paid ? 'paid' : 'verifying'}
      title={examTitle(order?.exam_id ?? null)}
      priceKurus={order?.amount_kurus ?? 0}
      orderId={orderId}
      onClose={onClose}
    />
  )
}
