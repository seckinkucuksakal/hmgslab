// Starts a PayTR iFrame payment for one exam.
// The signed-in user's order is opened (or reused) by create_exam_order under
// their own JWT, so every enrollment rule in the database still applies.
// Returns the PayTR iFrame token; the card form never touches our servers.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { base64Utf8, paytrConfig, paytrSign, toMerchantOid } from '../_shared/paytr.ts'

const PAYTR_TOKEN_URL = 'https://www.paytr.com/odeme/api/get-token'

// Where PayTR may send the browser back to (inside the iFrame) after paying.
const ALLOWED_ORIGINS = ['https://hmgslab.com', 'https://www.hmgslab.com', 'http://localhost:5173']

function corsHeaders(origin: string | null): HeadersInit {
  return {
    'Access-Control-Allow-Origin': origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

function json(body: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin')
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405, origin)

  const siteOrigin = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0]

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return json({ error: 'Oturum gerekli' }, 401, origin)

    const body = await req.json().catch(() => ({}))
    const examId = body?.exam_id
    const termsVersion = body?.terms_version
    if (typeof examId !== 'string' || !/^[0-9a-f-]{36}$/i.test(examId)) {
      return json({ error: 'Geçersiz deneme' }, 400, origin)
    }
    // Distance-selling consent is required before any payment starts.
    if (body?.accepted_terms !== true || typeof termsVersion !== 'string' || !termsVersion.trim()) {
      return json({ error: 'Devam etmek için sözleşmeleri onaylamalısın.' }, 400, origin)
    }

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: userData, error: userError } = await supabase.auth.getUser()
    const user = userData?.user
    if (userError || !user?.email) return json({ error: 'Oturum gerekli' }, 401, origin)

    // Enrollment rules (already enrolled, registration closed, ...) run here.
    const { data: order, error: orderError } = await supabase.rpc('create_exam_order', { p_exam_id: examId })
    if (orderError || !order) return json({ error: orderError?.message ?? 'Sipariş oluşturulamadı' }, 400, origin)

    const { error: consentError } = await supabase.rpc('accept_order_terms', {
      p_order_id: order.id,
      p_version: termsVersion,
    })
    if (consentError) return json({ error: 'Onay kaydedilemedi. Lütfen tekrar deneyin.' }, 400, origin)

    const { data: exam } = await supabase.from('exams').select('title').eq('id', examId).maybeSingle()
    const { data: profile } = await supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle()

    const { merchantId, merchantKey, merchantSalt, testMode } = paytrConfig()
    const merchantOid = toMerchantOid(order.id)
    const paymentAmount = String(order.amount_kurus) // kuruş: 149,90 TL -> 14990
    const userIp = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() ||
      req.headers.get('cf-connecting-ip') || '127.0.0.1'
    const basket = base64Utf8(JSON.stringify([
      [exam?.title ?? 'HMGSlab deneme sınavı', (order.amount_kurus / 100).toFixed(2), 1],
    ]))
    const noInstallment = '1'
    const maxInstallment = '0'
    const currency = 'TL'

    const hashStr = merchantId + userIp + merchantOid + user.email + paymentAmount + basket +
      noInstallment + maxInstallment + currency + testMode
    const paytrToken = await paytrSign(hashStr + merchantSalt, merchantKey)

    const form = new URLSearchParams({
      merchant_id: merchantId,
      user_ip: userIp,
      merchant_oid: merchantOid,
      email: user.email,
      payment_amount: paymentAmount,
      paytr_token: paytrToken,
      user_basket: basket,
      debug_on: testMode,
      no_installment: noInstallment,
      max_installment: maxInstallment,
      user_name: profile?.display_name?.trim() || user.email,
      user_address: 'Türkiye',
      user_phone: '0000000000',
      // the order id lets a full-page 3D Secure return show this order's result
      merchant_ok_url: `${siteOrigin}/odeme-sonuc.html?durum=ok&siparis=${order.id}`,
      merchant_fail_url: `${siteOrigin}/odeme-sonuc.html?durum=hata&siparis=${order.id}`,
      timeout_limit: '30',
      currency,
      test_mode: testMode,
      lang: 'tr',
    })

    const res = await fetch(PAYTR_TOKEN_URL, { method: 'POST', body: form })
    const result = await res.json().catch(() => null)
    if (!result || result.status !== 'success' || !result.token) {
      console.error('paytr get-token failed', { status: res.status, reason: result?.reason })
      return json({ error: 'Ödeme başlatılamadı. Lütfen tekrar deneyin.' }, 502, origin)
    }

    return json({ token: result.token, order_id: order.id }, 200, origin)
  } catch (err) {
    console.error('paytr-token error', err instanceof Error ? err.message : err)
    return json({ error: 'Ödeme başlatılamadı. Lütfen tekrar deneyin.' }, 500, origin)
  }
})
