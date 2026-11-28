// PayTR "Bildirim URL": PayTR posts the payment result here, server to server.
// This is the ONLY place an order becomes paid. The browser redirect
// (merchant_ok_url) is never trusted. No JWT: authenticity comes from
// PayTR's HMAC signature, checked before anything else.
//
// PayTR keeps resending the notification until it gets a plain "OK", so we
// answer "OK" once the result is safely stored (duplicates are harmless).
import { createClient } from 'npm:@supabase/supabase-js@2'
import { fromMerchantOid, paytrConfig, paytrSign, safeEqual } from '../_shared/paytr.ts'

const text = (body: string, status = 200) =>
  new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })

Deno.serve(async (req) => {
  if (req.method !== 'POST') return text('Method not allowed', 405)

  try {
    const form = await req.formData()
    const merchantOid = String(form.get('merchant_oid') ?? '')
    const status = String(form.get('status') ?? '')
    const totalAmount = String(form.get('total_amount') ?? '')
    const hash = String(form.get('hash') ?? '')

    const { merchantKey, merchantSalt } = paytrConfig()
    const expected = await paytrSign(merchantOid + merchantSalt + status + totalAmount, merchantKey)
    if (!hash || !safeEqual(hash, expected)) {
      console.error('paytr-callback: bad hash', { merchantOid })
      return text('PAYTR notification failed: bad hash', 400)
    }

    const orderId = fromMerchantOid(merchantOid)
    if (!orderId) {
      console.error('paytr-callback: unknown merchant_oid format', { merchantOid })
      return text('OK') // signed by PayTR but not one of ours; nothing to retry
    }

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false },
    })

    if (status === 'success') {
      const amount = Number.parseInt(totalAmount, 10)
      const { error } = await admin.rpc('paytr_order_paid', {
        p_order_id: orderId,
        p_merchant_oid: merchantOid,
        p_total_amount: Number.isFinite(amount) ? amount : 0,
      })
      if (error) {
        // Not "OK": PayTR will retry, and the error is in the function logs.
        console.error('paytr-callback: fulfil failed', { orderId, message: error.message })
        return text('ERROR', 500)
      }
      console.log('paytr-callback: paid', { orderId, totalAmount })
    } else {
      const { error } = await admin.rpc('paytr_order_failed', { p_order_id: orderId })
      if (error) {
        console.error('paytr-callback: mark failed errored', { orderId, message: error.message })
        return text('ERROR', 500)
      }
      console.log('paytr-callback: failed', {
        orderId,
        reason: form.get('failed_reason_code'),
        message: form.get('failed_reason_msg'),
      })
    }

    return text('OK')
  } catch (err) {
    console.error('paytr-callback error', err instanceof Error ? err.message : err)
    return text('ERROR', 500)
  }
})
