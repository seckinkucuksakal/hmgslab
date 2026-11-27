import { useLayoutEffect, useRef, useState } from 'react'

/**
 * On desktop, size an element to fill exactly the rest of the window below
 * it, so a screen fits without the page scrolling. Below `enabledFrom`
 * (phones, tablets) it returns null and the page scrolls normally.
 */
export function useFillViewport(enabledFrom = 1024) {
  const ref = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number | null>(null)

  useLayoutEffect(() => {
    const measure = () => {
      const el = ref.current
      if (!el || window.innerWidth < enabledFrom) {
        setHeight(null)
        return
      }
      const top = el.getBoundingClientRect().top + window.scrollY
      setHeight(Math.max(480, window.innerHeight - top - 36))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [enabledFrom])

  return { ref, height }
}
