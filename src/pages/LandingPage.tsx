import { Link, Navigate } from 'react-router-dom'
import { LandingLayout } from '../components/layout/LandingLayout'
import { useAuth } from '../hooks/useAuth'
import { SITE_NAME } from '../lib/brand'
import { SampleScreens } from '../components/landing/SampleScreens'
import { landingFeatures, pricingPlans } from '../lib/pricing'
import { routes } from '../lib/routes'

export function LandingPage() {
  const { session, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-gray-500">
        Yükleniyor…
      </div>
    )
  }

  if (session) {
    return <Navigate to={routes.home} replace />
  }

  return (
    <LandingLayout>
      <section className="border-b border-gray-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto max-w-6xl px-4 py-20 text-center sm:px-6 sm:py-28">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-gray-500 dark:text-slate-400">
            HMGS hazırlık platformu
          </p>
          <h1 className="mx-auto mt-4 max-w-4xl text-4xl font-semibold tracking-tight text-gray-900 sm:text-5xl dark:text-slate-100">
            <span className="block">Gerçek Sınav Ritminde</span>
            <span className="mt-1 block sm:mt-2">Deneme, Analiz ve Sonuç</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-gray-600 sm:text-lg dark:text-slate-400">
            {SITE_NAME} ile planlı canlı denemelere katılın, performansınızı ders
            bazında takip edin ve HMGS&apos;ye hazırlığınızı veriye dayalı
            yönetin.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={routes.kayit}
              className="rounded-md bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400"
            >
              Ücretsiz başla
            </Link>
            <Link
              to={routes.giris}
              className="rounded-md px-6 py-3 text-sm border border-blue-600 bg-blue-600 font-semibold text-white shadow-sm transition hover:border-blue-700 hover:bg-blue-700 disabled:cursor-not-allowed dark:border-blue-500 dark:bg-blue-500 dark:hover:border-blue-400 dark:hover:bg-blue-400"
            >
              Giriş yap
            </Link>
          </div>
        </div>
      </section>

      <section
        id="ozellikler"
        className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6"
      >
        <div className="text-center">
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-slate-100">
            Neden {SITE_NAME}?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-gray-600 dark:text-slate-400">
            Sadece soru çözmek değil; sınav gününe yakın bir deneyim sunuyoruz.
          </p>
        </div>

        <ul className="mt-12 grid gap-6 sm:grid-cols-3">
          {landingFeatures.map((feature) => (
            <li
              key={feature.title}
              className="rounded-xl border border-gray-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-base font-medium text-gray-900 dark:text-slate-100">
                {feature.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-slate-400">
                {feature.description}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <SampleScreens />

      <section
        id="fiyatlar"
        className="scroll-mt-20 border-t border-gray-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="text-center">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-slate-100">
              Fiyatlar
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-gray-600 dark:text-slate-400">
              İlk deneme ücretsiz. Sonraki her deneme ayrı ayrı satın alınır;
              paket veya abonelik zorunluluğu yok.
            </p>
          </div>

          <ul className="mx-auto mt-12 grid max-w-3xl gap-6 sm:grid-cols-2">
            {pricingPlans.map((plan) => (
              <li
                key={plan.id}
                className={[
                  'flex flex-col rounded-xl border p-6',
                  plan.highlighted
                    ? 'border-gray-900 bg-gray-50 shadow-sm ring-1 ring-gray-900/10 dark:border-blue-600 dark:bg-slate-950 dark:ring-blue-600/30'
                    : 'border-gray-200 bg-white dark:border-slate-800 dark:bg-slate-900',
                ].join(' ')}
              >
                {plan.highlighted && (
                  <span className="mb-4 inline-flex w-fit rounded-full bg-blue-600 px-2.5 py-0.5 text-xs font-medium text-white dark:bg-blue-500">
                    Şu an açık
                  </span>
                )}
                <h3 className="text-lg font-semibold text-gray-900 dark:text-slate-100">
                  {plan.name}
                </h3>
                <p className="mt-1 text-sm text-gray-600 dark:text-slate-400">
                  {plan.description}
                </p>
                <p className="mt-6 text-2xl font-semibold text-gray-900 dark:text-slate-100">
                  {plan.priceLabel}
                </p>
                <ul className="mt-6 flex-1 space-y-2.5 text-sm text-gray-600 dark:text-slate-400">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex gap-2">
                      <span className="text-gray-400 dark:text-slate-500">✓</span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                {plan.available ? (
                  <Link
                    to={plan.ctaHref}
                    className="mt-8 block rounded-md bg-blue-600 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-500 dark:hover:bg-blue-400"
                  >
                    {plan.ctaLabel}
                  </Link>
                ) : (
                  <span
                    aria-disabled="true"
                    className="mt-8 block cursor-not-allowed rounded-md px-4 py-2.5 text-center text-sm border border-blue-600 bg-blue-600 font-semibold text-white shadow-sm transition hover:border-blue-700 hover:bg-blue-700 disabled:cursor-not-allowed dark:border-blue-500 dark:bg-blue-500 dark:hover:border-blue-400 dark:hover:bg-blue-400 opacity-100"
                  >
                    {plan.ctaLabel}
                  </span>
                )}
              </li>
            ))}
          </ul>

          <p className="mt-8 text-center text-xs text-gray-500 dark:text-slate-500">
            Online ödeme yakında aktif olacak.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 text-center sm:px-6">
        <h2 className="text-2xl font-semibold text-gray-900 dark:text-slate-100">
          Hazırlığa bugün başlayın
        </h2>
        <p className="mx-auto mt-3 max-w-lg text-sm text-gray-600 dark:text-slate-400">
          Hesap oluşturun ve aktif denemeleri hemen çözmeye başlayın.
        </p>
        <Link
          to={routes.kayit}
          className="mt-8 inline-flex rounded-md bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400"
        >
          Kayıt ol
        </Link>
      </section>
    </LandingLayout>
  )
}
