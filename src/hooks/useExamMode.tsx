import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useConfirm, type ConfirmOptions } from './useConfirm'

/**
 * "Exam mode": once a user is in an exam lobby, leaving through the site's
 * own navigation (header tabs, logo, profile/settings, sign-out) or the
 * browser's back button asks first.
 */
type ExamModeValue = {
  active: boolean
  setActive: (active: boolean) => void
}

const ExamModeContext = createContext<ExamModeValue | null>(null)

const LEAVE_EXAM_DIALOG: ConfirmOptions = {
  title: 'Sınavdan ayrılıyorsun',
  message:
    'Sınav salonundan çıkmak üzeresin. Sınav başladıktan sonra 10 dakika içinde girmezsen hakkın yanar ve bu sınava bir daha giremezsin.',
  confirmLabel: 'Salondan çık',
  cancelLabel: 'Salonda kal',
  tone: 'danger',
}

const GUARD_STATE_KEY = 'examModeGuard'

export function ExamModeProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false)
  return <ExamModeContext.Provider value={{ active, setActive }}>{children}</ExamModeContext.Provider>
}

/**
 * Turn exam mode on while `active` is true. Also warns on tab close / reload,
 * and asks before the browser's back button leaves the page.
 */
export function useExamMode(active: boolean) {
  const context = useContext(ExamModeContext)
  const setActive = context?.setActive
  const confirm = useConfirm()

  useEffect(() => {
    if (!setActive) return
    setActive(active)
    return () => setActive(false)
  }, [active, setActive])

  useEffect(() => {
    if (!active) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [active])

  // Back button: keep a guard entry (same URL) on top of the history. Going
  // back pops it; we then ask, and either restore it or really go back.
  useEffect(() => {
    if (!active) return
    const pushGuard = () =>
      window.history.pushState({ ...window.history.state, [GUARD_STATE_KEY]: true }, '')
    if (!window.history.state?.[GUARD_STATE_KEY]) pushGuard()

    let leaving = false
    let asking = false
    const onPopState = () => {
      if (leaving || asking) return
      if (window.history.state?.[GUARD_STATE_KEY]) return // moved forward onto the guard
      asking = true
      void confirm(LEAVE_EXAM_DIALOG).then((ok) => {
        asking = false
        if (ok) {
          leaving = true
          window.history.back()
        } else {
          pushGuard()
        }
      })
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [active, confirm])
}

/** Whether exam mode is on right now. */
export function useExamModeActive(): boolean {
  return useContext(ExamModeContext)?.active ?? false
}

/**
 * Wrap a navigation: runs it straight away outside exam mode, otherwise only
 * after the user confirms leaving the exam.
 */
export function useLeaveExamGuard() {
  const context = useContext(ExamModeContext)
  const confirm = useConfirm()
  const active = context?.active ?? false

  return useCallback(
    async (proceed: () => void | Promise<void>) => {
      if (!active) {
        await proceed()
        return
      }
      const ok = await confirm(LEAVE_EXAM_DIALOG)
      if (ok) await proceed()
    },
    [active, confirm],
  )
}
