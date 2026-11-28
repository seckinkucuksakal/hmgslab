import { createContext } from 'react'
import type { ConfirmOptions } from './useConfirm'

/**
 * "Exam mode": once a user is in an exam lobby, leaving through the site's
 * own navigation (header tabs, logo, profile/settings, sign-out) or the
 * browser's back button asks first. Provider: components/ExamModeProvider.
 */
export type ExamModeValue = {
  active: boolean
  setActive: (active: boolean) => void
}

export const ExamModeContext = createContext<ExamModeValue | null>(null)

export const LEAVE_EXAM_DIALOG: ConfirmOptions = {
  title: 'Sınavdan ayrılıyorsun',
  message:
    'Sınav salonundan çıkmak üzeresin. Sınav başladıktan sonra 10 dakika içinde girmezsen hakkın yanar ve bu sınava bir daha giremezsin.',
  confirmLabel: 'Salondan çık',
  cancelLabel: 'Salonda kal',
  tone: 'danger',
}

export const GUARD_STATE_KEY = 'examModeGuard'
