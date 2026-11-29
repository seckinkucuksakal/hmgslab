import { Suspense } from 'react'
import { PageLoading } from '../PageLoading'
import { Outlet } from 'react-router-dom'
import { AppHeader } from './AppHeader'
import { ResultReleaseNotifier } from '../ResultReleaseNotifier'

export function AppLayout() {
  return (
    <div className="min-h-screen bg-gray-50">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Suspense fallback={<PageLoading />}>
          <Outlet />
        </Suspense>
      </main>
      <ResultReleaseNotifier />
    </div>
  )
}
