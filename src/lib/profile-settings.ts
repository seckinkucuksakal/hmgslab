import { supabase } from './supabase'
import { getAuthErrorMessage } from './auth-errors'

/** Display name length; the database enforces the same maximum. */
export const DISPLAY_NAME_MIN = 2
export const DISPLAY_NAME_MAX = 20

/** Validation message for a display name, or null when it is fine. */
export function displayNameProblem(name: string): string | null {
  const length = name.trim().length
  if (length < DISPLAY_NAME_MIN) return `Görünen ad en az ${DISPLAY_NAME_MIN} karakter olmalıdır.`
  if (length > DISPLAY_NAME_MAX) return `Görünen ad en fazla ${DISPLAY_NAME_MAX} karakter olabilir.`
  return null
}

export function getProfileSettingsErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    const message = error.message
    if (message.includes('Unauthorized')) {
      return 'Bu işlem için oturum açmanız gerekiyor.'
    }
    if (message.includes('display_name')) {
      return `Görünen ad ${DISPLAY_NAME_MIN}–${DISPLAY_NAME_MAX} karakter arasında olmalıdır.`
    }
    return getAuthErrorMessage(error)
  }

  return 'İşlem tamamlanamadı. Lütfen tekrar deneyin.'
}

export async function updateDisplayName(
  userId: string,
  displayName: string,
): Promise<void> {
  const trimmed = displayName.trim()

  if (displayNameProblem(trimmed)) {
    throw new Error('display_name')
  }

  const { error: profileError } = await supabase
    .from('profiles')
    .update({ display_name: trimmed })
    .eq('id', userId)

  if (profileError) throw profileError

  const { error: metadataError } = await supabase.auth.updateUser({
    data: { display_name: trimmed },
  })

  if (metadataError) throw metadataError
}

export async function updateLeaderboardVisibility(
  userId: string,
  show: boolean,
): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ show_in_leaderboard: show })
    .eq('id', userId)

  if (error) throw error
}

export async function changePassword(
  email: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email,
    password: currentPassword,
  })

  if (verifyError) throw verifyError

  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) throw error
}

export async function deleteOwnAccount(): Promise<void> {
  const { error } = await supabase.rpc('delete_own_account')
  if (error) throw error
}
