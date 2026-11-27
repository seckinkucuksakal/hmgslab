import { Navigate, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from '../hooks/useAuth'
import { routes } from '../lib/routes'
import { PageLoading } from './PageLoading'

type ProtectedRouteProps = {
  children: ReactNode
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { session, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <PageLoading fullScreen />
  }

  if (!session) {
    return <Navigate to={routes.giris} state={{ from: location }} replace />
  }

  return children
}
