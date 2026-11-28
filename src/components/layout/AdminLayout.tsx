import { Suspense } from 'react'
import { PageLoading } from '../PageLoading'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { ThemeToggle } from '../ThemeToggle'
import { SiteLogo } from '../SiteLogo'
import { SITE_NAME } from '../../lib/brand'
import { routes } from '../../lib/routes'
import { adminGhostButton } from '../admin/AdminUI'

// Prefix match, so "Sorular" stays highlighted on /yonetim/sorular/yeni etc.
const navItems = [
  { to: routes.yonetimSorular, label: 'Sorular' },
  { to: routes.yonetimDenemeler, label: 'Denemeler' },
  { to: routes.yonetimDersler, label: 'Dersler ve Konular' },
  { to: routes.yonetimOdemeler, label: 'Ödemeler' },
]

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  [
    'inline-flex items-center whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition',
    isActive
      ? 'bg-white text-gray-900 shadow-sm ring-1 ring-gray-200/70'
      : 'text-gray-600 hover:bg-white/60 hover:text-gray-900',
  ].join(' ')

export function AdminLayout() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-40 border-b border-gray-200/70 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-5">
            <Link to={routes.yonetimSorular} className="flex shrink-0 items-center gap-2.5">
              <SiteLogo size={30} />
              <span className="hidden text-base font-semibold tracking-tight text-gray-900 sm:inline">
                {SITE_NAME}
              </span>
              <span className="rounded-md bg-gray-900 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-white">
                ADMIN
              </span>
            </Link>
            <nav className="hidden items-center gap-0.5 rounded-full border border-gray-200/60 bg-gray-100/80 p-1 md:flex">
              {navItems.map((item) => (
                <NavLink key={item.to} to={item.to} className={navLinkClass}>
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle compact />
            <Link to={routes.home} className={adminGhostButton}>
              Uygulamaya dön
            </Link>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-gray-200/70 px-4 py-2 md:hidden">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} className={navLinkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Suspense fallback={<PageLoading />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}
