import { supabase } from './supabase'

/** PayTR's hosted card form, loaded in an iFrame with the token. */
export const paytrIframeUrl = (token: string) => `https://www.paytr.com/odeme/guvenli/${token}`

export type PaytrStart = { token: string; order_id: string }

/**
 * Opens (or reuses) the order for this exam and gets a PayTR iFrame token
 * from the paytr-token Edge Function. Card data never reaches our servers.
 */
export async function startPaytrPayment(examId: string): Promise<PaytrStart> {
  const { data, error } = await supabase.functions.invoke<PaytrStart & { error?: string }>('paytr-token', {
    body: { exam_id: examId },
  })
  if (error) {
    // The function answers with { error } for rule violations (already enrolled, closed, ...).
    const context = (error as { context?: Response }).context
    const body = context ? await context.json().catch(() => null) : null
    throw new Error(body?.error ?? 'Ödeme başlatılamadı. Lütfen tekrar deneyin.')
  }
  if (!data?.token || !data.order_id) throw new Error('Ödeme başlatılamadı. Lütfen tekrar deneyin.')
  return data
}

export type OrderStatus = 'pending' | 'paid' | 'canceled' | 'failed'

/** The order's status as the server sees it (only PayTR's callback sets "paid"). */
export async function getOrderStatus(orderId: string): Promise<OrderStatus | null> {
  const { data, error } = await supabase.rpc('get_my_credit_orders')
  if (error) throw error
  const order = (data as { id: string; status: OrderStatus }[]).find((o) => o.id === orderId)
  return order?.status ?? null
}

/** Abandon an unpaid order so a retry starts a fresh one. */
export async function cancelOrder(orderId: string): Promise<void> {
  await supabase.rpc('cancel_credit_order', { p_order_id: orderId })
}

/** Message the result page (public/odeme-sonuc.html) posts from inside the iFrame. */
export type PaytrResultMessage = { type: 'paytr-result'; ok: boolean }
