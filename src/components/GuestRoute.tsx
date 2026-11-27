import { Navigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from '../hooks/useAuth'
import { routes } from '../lib/routes'
import { PageLoading } from './PageLoading'

type GuestRouteProps = {
  children: ReactNode
}

export function GuestRoute({ children }: GuestRouteProps) {
  const { session, loading } = useAuth()

  if (loading) {
    return <PageLoading fullScreen />
  }

  if (session) {
    return <Navigate to={routes.home} replace />
  }

  return children
}
