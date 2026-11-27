import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { AuthContext } from '../hooks/useAuth'

type AuthProviderProps = {
  children: ReactNode
}

/**
 * Supabase emits a fresh session object on every token refresh and whenever
 * the tab regains focus. Keep the previous user object while it is the same
 * account (and unchanged), so effects keyed on `user` do not refetch and
 * guarded screens do not fall back to a loading state.
 */
function sameUser(a: User | null, b: User | null): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return a.id === b.id && a.updated_at === b.updated_at && a.email === b.email
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const apply = (next: Session | null) => {
      setSession(next)
      const nextUser = next?.user ?? null
      setUser((prev) => (sameUser(prev, nextUser) ? prev : nextUser))
      setLoading(false)
    }

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => apply(session))
      .catch(() => apply(null))

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => apply(session))

    return () => subscription.unsubscribe()
  }, [])

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut()

    if (error) {
      // The server-side revoke failed (offline, or the refresh token is
      // already gone). Drop the local session anyway so the user is not left
      // in a half-signed-in state that bounces them back into the app.
      if (import.meta.env.DEV) console.error('[auth] signOut', error)
      await supabase.auth.signOut({ scope: 'local' })
    }
  }, [])

  const value = useMemo(
    () => ({ session, user, loading, signOut }),
    [session, user, loading, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
