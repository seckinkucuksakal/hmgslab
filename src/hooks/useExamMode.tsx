import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useConfirm } from './useConfirm'

/**
 * "Exam mode": once a user is in an exam lobby, leaving through the site's
 * own navigation (header tabs, logo, profile/settings, sign-out) asks first.
 */
type ExamModeValue = {
  active: boolean
  setActive: (active: boolean) => void
}

const ExamModeContext = createContext<ExamModeValue | null>(null)

export function ExamModeProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false)
  return <ExamModeContext.Provider value={{ active, setActive }}>{children}</ExamModeContext.Provider>
}

/** Turn exam mode on while `active` is true; also warns on tab close / reload. */
export function useExamMode(active: boolean) {
  const context = useContext(ExamModeContext)
  const setActive = context?.setActive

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
      const ok = await confirm({
        title: 'Sınavdan ayrılıyorsun',
        message:
          'Sınav salonundan çıkmak üzeresin. Sınav başladıktan sonra 10 dakika içinde girmezsen hakkın yanar ve bu sınava bir daha giremezsin.',
        confirmLabel: 'Salondan çık',
        cancelLabel: 'Salonda kal',
        tone: 'danger',
      })
      if (ok) await proceed()
    },
    [active, confirm],
  )
}
