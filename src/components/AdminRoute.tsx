import { Navigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useProfile } from '../hooks/useProfile'
import { routes } from '../lib/routes'
import { PageLoading } from './PageLoading'
import { LoadError } from './LoadError'

type AdminRouteProps = {
  children: ReactNode
}

export function AdminRoute({ children }: AdminRouteProps) {
  const { isAdmin, loading, error, profile, refetch } = useProfile()

  if (loading) {
    return <PageLoading fullScreen />
  }

  // A failed profile load is not proof the user is not an admin: let them retry.
  if (error && !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <LoadError message="Yetkiniz kontrol edilemedi." onRetry={() => void refetch()} />
      </div>
    )
  }

  if (!isAdmin) {
    return <Navigate to={routes.home} replace />
  }

  return children
}
