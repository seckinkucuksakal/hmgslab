import { useState, type ReactNode } from 'react'
import { ExamModeContext } from '../hooks/examModeContext'

/** Holds whether exam mode is on; see hooks/useExamMode. */
export function ExamModeProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false)
  return <ExamModeContext.Provider value={{ active, setActive }}>{children}</ExamModeContext.Provider>
}
