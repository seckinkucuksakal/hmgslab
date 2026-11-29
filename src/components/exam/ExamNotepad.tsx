import { useEffect, useRef, useState } from 'react'
import { loadExamNotes, saveExamNotes } from '../../lib/exam-notes'
import { useTheme } from '../../hooks/useTheme'

type ExamNotepadProps = {
  storageKey: string | null
}

/**
 * Scratch pad during the exam, docked to the left edge. A small tab with an
 * arrow sits at the middle of the edge; tapping it slides the pad in from the
 * left, tapping again (or Esc) slides it back. Only a writing area, with the
 * HMGSlab mark faintly behind the text. Text is saved as you type.
 */
export function ExamNotepad({ storageKey }: ExamNotepadProps) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(() => (storageKey ? loadExamNotes(storageKey) : ''))
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const { isDark } = useTheme()

  useEffect(() => {
    if (!storageKey) return
    const timer = window.setTimeout(() => saveExamNotes(storageKey, text), 300)
    return () => window.clearTimeout(timer)
  }, [text, storageKey])

  useEffect(() => {
    if (!open) return
    const area = areaRef.current
    if (area) {
      area.focus({ preventScroll: true })
      // continue writing where the notes end
      area.setSelectionRange(area.value.length, area.value.length)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div
      className="fixed left-0 top-1/2 z-40 flex items-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
      style={{ transform: `translate(${open ? '0px' : 'calc(-100% + 1.75rem)'}, -50%)` }}
    >
      <section
        id="exam-notepad"
        aria-label="Not defteri"
        aria-hidden={!open}
        inert={!open}
        className={`flex h-[min(26rem,62dvh)] w-[min(20rem,calc(100vw-3rem))] flex-col overflow-hidden rounded-r-xl border border-l-0 border-gray-200 bg-white transition-shadow duration-500 dark:border-slate-700 dark:bg-slate-900 ${
          open ? 'shadow-xl' : 'shadow-none'
        }`}
      >
        <div className="shrink-0 border-b border-gray-100 px-3 py-2 dark:border-slate-800">
          <span className="text-xs font-medium text-gray-500 dark:text-slate-400">Notlar</span>
        </div>
        <div className="relative min-h-0 flex-1">
          <div
            aria-hidden
            className={`pointer-events-none absolute inset-0 flex select-none flex-col items-center justify-center ${
              isDark ? 'opacity-[0.07] mix-blend-screen' : 'opacity-[0.06] mix-blend-multiply'
            }`}
          >
            <img
              src={isDark ? '/web-app-manifest-dark-512x512.png' : '/web-app-manifest-512x512.png'}
              alt=""
              draggable={false}
              className="h-36 w-36 object-contain"
            />
            <span className={`mt-1 text-lg font-bold tracking-wide ${isDark ? 'text-white' : 'text-black'}`}>
              hmgslab.com
            </span>
          </div>
          <textarea
            ref={areaRef}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Not al…"
            spellCheck={false}
            className="relative h-full w-full resize-none bg-transparent px-3 py-2 text-[15px] leading-relaxed text-gray-900 outline-none placeholder:text-gray-400 dark:text-slate-100"
          />
        </div>
      </section>

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="exam-notepad"
        aria-label={open ? 'Not defterini kapat' : 'Not defterini aç'}
        title={open ? 'Notları kapat' : 'Notlar'}
        className="relative flex h-28 w-7 shrink-0 touch-manipulation flex-col items-center justify-center gap-2 rounded-r-xl border border-l-0 border-gray-200 bg-white text-gray-500 shadow-md transition hover:bg-gray-50 hover:text-blue-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
      >
        {/* reads bottom to top along the edge */}
        <span className="rotate-180 text-[10px] font-semibold uppercase tracking-[0.2em] [writing-mode:vertical-rl]">
          Notlar
        </span>
        <svg
          viewBox="0 0 20 20"
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-500 ${open ? 'rotate-180' : ''}`}
          aria-hidden
        >
          <path d="M7.5 4.5 13 10l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  )
}
