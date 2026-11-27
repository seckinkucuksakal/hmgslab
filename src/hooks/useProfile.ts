import { createContext, useContext } from 'react'
import type { Profile } from '../types/profile'

export type ProfileContextValue = {
  profile: Profile | null
  displayName: string
  isAdmin: boolean
  /** True only until the first profile load for the signed-in user finishes. */
  loading: boolean
  /** Set when the profile could not be loaded. */
  error: boolean
  /** Reloads in the background; never puts the app back into `loading`. */
  refetch: () => Promise<void>
}

export const ProfileContext = createContext<ProfileContextValue | undefined>(undefined)

export function useProfile(): ProfileContextValue {
  const context = useContext(ProfileContext)
  if (!context) {
    throw new Error('useProfile must be used within ProfileProvider')
  }
  return context
}
