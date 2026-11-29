import { supabase } from './supabase'

/** PayTR's hosted card form, loaded in an iFrame with the token. */
export const paytrIframeUrl = (token: string) => `https://www.paytr.com/odeme/guvenli/${token}`

export type PaytrStart = { token: string; order_id: string }

/**
 * Version of the Ön Bilgilendirme Formu + Mesafeli Satış Sözleşmesi the buyer
 * accepts. Stored on the order; bump it whenever those texts change.
 */
export const TERMS_VERSION = '2026-11-28'

/**
 * Opens (or reuses) the order for this exam, records the buyer's consent and
 * gets a PayTR iFrame token from the paytr-token Edge Function. Call it only
 * after the buyer ticked the consent boxes. Card data never reaches our servers.
 */
export async function startPaytrPayment(examId: string): Promise<PaytrStart> {
  const { data, error } = await supabase.functions.invoke<PaytrStart & { error?: string }>('paytr-token', {
    body: { exam_id: examId, accepted_terms: true, terms_version: TERMS_VERSION },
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

export type MyOrder = {
  id: string
  status: OrderStatus
  amount_kurus: number
  exam_id: string | null
}

/** One of my recent orders as the server sees it (only PayTR's callback sets "paid"). */
export async function getMyOrder(orderId: string): Promise<MyOrder | null> {
  const { data, error } = await supabase.rpc('get_my_credit_orders')
  if (error) throw error
  return (data as MyOrder[]).find((o) => o.id === orderId) ?? null
}

/** The order's status as the server sees it. */
export async function getOrderStatus(orderId: string): Promise<OrderStatus | null> {
  return (await getMyOrder(orderId))?.status ?? null
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isOrderId = (value: string | null): value is string => !!value && UUID_RE.test(value)

/** Abandon an unpaid order so a retry starts a fresh one. */
export async function cancelOrder(orderId: string): Promise<void> {
  await supabase.rpc('cancel_credit_order', { p_order_id: orderId })
}

/** Message the result page (public/odeme-sonuc.html) posts from inside the iFrame. */
export type PaytrResultMessage = { type: 'paytr-result'; ok: boolean }
