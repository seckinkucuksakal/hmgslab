// PayTR helpers shared by paytr-token and paytr-callback.
// Secrets live in Supabase Edge Function secrets, never in the client bundle.

export function paytrConfig() {
  const merchantId = Deno.env.get('PAYTR_MERCHANT_ID')?.trim()
  const merchantKey = Deno.env.get('PAYTR_MERCHANT_KEY')?.trim()
  const merchantSalt = Deno.env.get('PAYTR_MERCHANT_SALT')?.trim()
  const testMode = Deno.env.get('PAYTR_TEST_MODE')?.trim() === '1' ? '1' : '0'
  if (!merchantId || !merchantKey || !merchantSalt) {
    throw new Error('PayTR secrets are not configured')
  }
  return { merchantId, merchantKey, merchantSalt, testMode }
}

/** base64( HMAC-SHA256(message, key) ), the signature PayTR uses everywhere. */
export async function paytrSign(message: string, key: string): Promise<string> {
  const enc = new TextEncoder()
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(key),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(message)))
  let binary = ''
  for (const byte of sig) binary += String.fromCharCode(byte)
  return btoa(binary)
}

/** Constant-time comparison, so signature checks do not leak timing. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/** PayTR order ids must be alphanumeric: our order UUID without dashes. */
export const toMerchantOid = (orderId: string) => orderId.replaceAll('-', '')

export function fromMerchantOid(oid: string): string | null {
  if (!/^[0-9a-f]{32}$/i.test(oid)) return null
  return `${oid.slice(0, 8)}-${oid.slice(8, 12)}-${oid.slice(12, 16)}-${oid.slice(16, 20)}-${oid.slice(20)}`
}

/** UTF-8 safe base64 (the basket contains Turkish characters). */
export function base64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}
