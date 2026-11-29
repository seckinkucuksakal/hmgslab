/** Exam scratch notes live on this device only, per attempt, and are wiped when the exam ends. */
export const examNotesKey = (userId: string, attemptId: string) => `hmgslab:exam-notes:${userId}:${attemptId}`

export function loadExamNotes(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}

export function saveExamNotes(key: string, text: string) {
  try {
    if (text) window.localStorage.setItem(key, text)
    else window.localStorage.removeItem(key)
  } catch {
    // storage full or blocked: the note still lives in this tab
  }
}

export function clearExamNotes(key: string) {
  saveExamNotes(key, '')
}
