import { useEffect, useRef, useState } from 'react'

export type BoxSize = { width: number; height: number }

// The size of the element given ref, kept up to date as it changes, when measure is set. It is null until the element
// has been measured, and while it has no area, which is also what a browser without ResizeObserver gives.
export function useBoxSize<T extends Element>(measure: boolean) {
  const ref = useRef<T>(null)
  const [size, setSize] = useState<BoxSize | null>(null)

  useEffect(() => {
    const element = ref.current
    if (!measure || element === null || typeof ResizeObserver === 'undefined') {
      return
    }
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize(width > 0 && height > 0 ? { width, height } : null)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [measure])

  return { ref, size: measure ? size : null }
}
