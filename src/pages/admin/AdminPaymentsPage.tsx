import { useEffect, useMemo, useState } from 'react'
import { LoadError } from '../../components/LoadError'
import { PageLoading } from '../../components/PageLoading'
import { formatTry } from '../../lib/credits'
import { formatIstanbulDateTimeShort } from '../../lib/istanbul-time'
import { supabase } from '../../lib/supabase'

type OrderStatus = 'pending' | 'paid' | 'canceled' | 'failed'

export type AdminOrder = {
  id: string
  status: OrderStatus
  amount_kurus: number
  provider: string | null
  provider_ref: string | null
  created_at: string
  paid_at: string | null
  terms_accepted_at: string | null
  terms_version: string | null
  user_email: string | null
  user_name: string | null
  exam_title: string | null
}

const statusLabels: Record<OrderStatus, string> = {
  paid: 'Ödendi',
  pending: 'Bekliyor',
  failed: 'Başarısız',
  canceled: 'İptal',
}

const statusDot: Record<OrderStatus, string> = {
  paid: 'bg-emerald-500',
  pending: 'bg-amber-400',
  failed: 'bg-red-500',
  canceled: 'bg-gray-300',
}

const statusText: Record<OrderStatus, string> = {
  paid: 'text-emerald-700',
  pending: 'text-amber-700',
  failed: 'text-red-700',
  canceled: 'text-gray-500',
}

const filters: (OrderStatus | null)[] = [null, 'paid', 'pending', 'failed', 'canceled']

const dateFormatter = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

/** PayTR's merchant_oid, the number to search for in the PayTR panel. */
const merchantOid = (order: AdminOrder) =>
  order.provider === 'paytr' && order.provider_ref ? order.provider_ref : order.id.replaceAll('-', '')

/** Orders for support: who paid what, when, PayTR reference and consent. */
export function AdminPaymentsPage() {
  const [filter, setFilter] = useState<OrderStatus | null>(null)
  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  // One request for the latest 200; filters and counts work on that list.
  useEffect(() => {
    let cancelled = false
    supabase
      .rpc('admin_list_credit_orders', { p_status: null, p_limit: 200 })
      .then(({ data, error }) => {
        if (cancelled) return
        setFailed(Boolean(error))
        setOrders(error ? [] : ((data ?? []) as AdminOrder[]))
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const counts = useMemo(() => {
    const c: Record<OrderStatus, number> = { paid: 0, pending: 0, failed: 0, canceled: 0 }
    for (const o of orders) c[o.status]++
    return c
  }, [orders])
  const paidTotal = useMemo(
    () => orders.filter((o) => o.status === 'paid').reduce((sum, o) => sum + o.amount_kurus, 0),
    [orders],
  )
  const visible = filter ? orders.filter((o) => o.status === filter) : orders

  const retry = () => {
    setLoading(true)
    setReloadKey((key) => key + 1)
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Ödemeler</h1>
          <p className="mt-1 text-sm text-gray-500">Son 200 sipariş. İadeler PayTR mağaza panelinden yapılır.</p>
        </div>
      </div>

      {loading ? (
        <PageLoading label="Ödemeler yükleniyor…" />
      ) : failed ? (
        <LoadError className="mt-6" message="Ödemeler yüklenemedi." onRetry={retry} />
      ) : (
        <>
          <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Tahsilat" value={formatTry(paidTotal)} strong />
            <Stat label="Ödenen sipariş" value={String(counts.paid)} />
            <Stat label="Bekleyen" value={String(counts.pending)} />
            <Stat label="Başarısız / iptal" value={String(counts.failed + counts.canceled)} />
          </dl>

          <div className="mt-6 flex flex-wrap gap-1.5" role="group" aria-label="Durum filtresi">
            {filters.map((key) => {
              const active = filter === key
              const count = key ? counts[key] : orders.length
              return (
                <button
                  key={key ?? 'all'}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(key)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                    active
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                  }`}
                >
                  {key ? statusLabels[key] : 'Tümü'}
                  <span className={`tabular-nums ${active ? 'text-blue-100' : 'text-gray-400'}`}>{count}</span>
                </button>
              )
            })}
          </div>

          {visible.length === 0 ? (
            <p className="mt-6 rounded-lg border border-dashed border-gray-200 px-4 py-10 text-center text-sm text-gray-500">
              Bu filtrede sipariş yok.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto rounded-xl border border-gray-200 bg-white">
              <table className="w-full min-w-[52rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-xs text-gray-500">
                    <th className="px-4 py-3 font-medium">Kullanıcı</th>
                    <th className="px-4 py-3 font-medium">Deneme</th>
                    <th className="px-4 py-3 text-right font-medium">Tutar</th>
                    <th className="px-4 py-3 font-medium">Durum</th>
                    <th className="px-4 py-3 font-medium">Tarih</th>
                    <th className="px-4 py-3 font-medium">PayTR no</th>
                    <th className="px-4 py-3 font-medium">Onay</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {visible.map((o) => (
                    <OrderRow key={o.id} order={o} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function Stat({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white px-4 py-3">
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className={`mt-1 tabular-nums tracking-tight ${strong ? 'text-xl font-semibold text-gray-900' : 'text-xl font-semibold text-gray-700'}`}>
        {value}
      </dd>
    </div>
  )
}

function OrderRow({ order }: { order: AdminOrder }) {
  const [copied, setCopied] = useState(false)
  const oid = merchantOid(order)
  const name = order.user_name?.trim()
  const muted = order.status === 'canceled'

  const copy = async () => {
    await navigator.clipboard.writeText(oid).catch(() => {})
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <tr className={`align-middle hover:bg-gray-50/70 ${muted ? 'text-gray-400' : ''}`}>
      <td className="max-w-[14rem] px-4 py-3">
        <div className={`truncate ${muted ? '' : 'text-gray-900'}`}>{name || order.user_email || '—'}</div>
        {name && order.user_email && <div className="truncate text-xs text-gray-500">{order.user_email}</div>}
      </td>
      <td className={`max-w-[13rem] truncate px-4 py-3 ${muted ? '' : 'text-gray-700'}`} title={order.exam_title ?? ''}>
        {order.exam_title ?? <span className="text-gray-300">—</span>}
      </td>
      <td className={`whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums ${muted ? '' : 'text-gray-900'}`}>
        {formatTry(order.amount_kurus)}
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${statusText[order.status]}`}>
          <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${statusDot[order.status]}`} />
          {statusLabels[order.status]}
        </span>
      </td>
      <td
        className="whitespace-nowrap px-4 py-3 tabular-nums text-gray-600"
        title={order.paid_at ? `Ödeme: ${formatIstanbulDateTimeShort(order.paid_at)}` : undefined}
      >
        {dateFormatter.format(new Date(order.paid_at ?? order.created_at))}
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        <button
          type="button"
          onClick={() => void copy()}
          title={`${oid} · kopyala`}
          className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 font-mono text-xs text-gray-500 hover:bg-gray-100 hover:text-gray-900"
        >
          {oid.slice(0, 10)}…
          <span className="font-sans text-[11px] text-gray-400">{copied ? 'Kopyalandı' : 'Kopyala'}</span>
        </button>
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        {order.terms_accepted_at ? (
          <span
            className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700"
            title={`${formatIstanbulDateTimeShort(order.terms_accepted_at)} · sürüm ${order.terms_version ?? '—'}`}
          >
            ✓ Onaylı
          </span>
        ) : (
          <span className="text-xs text-gray-300">—</span>
        )}
      </td>
    </tr>
  )
}
