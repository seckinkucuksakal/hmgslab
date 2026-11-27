import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import { ProfileContext } from '../hooks/useProfile'
import type { Profile } from '../types/profile'

/**
 * Loads the signed-in user's profile once and shares it, instead of every
 * header, guard and page fetching it on its own.
 */
export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id ?? null
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const requestRef = useRef(0)

  const load = useCallback(async (id: string) => {
    const requestId = ++requestRef.current
    const { data, error: fetchError } = await supabase
      .from('profiles')
      .select('id, display_name, role, show_in_leaderboard, created_at')
      .eq('id', id)
      .single()

    if (requestId !== requestRef.current) return
    if (fetchError) {
      setError(true)
    } else {
      setProfile(data)
      setError(false)
    }
    setLoadedFor(id)
  }, [])

  useEffect(() => {
    if (!userId) {
      requestRef.current++
      setProfile(null)
      setError(false)
      setLoadedFor(null)
      return
    }
    void load(userId)
  }, [userId, load])

  const refetch = useCallback(async () => {
    if (userId) await load(userId)
  }, [userId, load])

  const loading = authLoading || (userId !== null && loadedFor !== userId)
  const currentProfile = profile?.id === userId ? profile : null

  const value = useMemo(
    () => ({
      profile: currentProfile,
      displayName:
        currentProfile?.display_name?.trim() || user?.email?.split('@')[0] || 'Kullanıcı',
      isAdmin: currentProfile?.role === 'admin',
      loading,
      error,
      refetch,
    }),
    [currentProfile, user, loading, error, refetch],
  )

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>
}
