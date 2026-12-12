import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { drawingPoint } from './pointerTarget'
import type { Point } from './stationPositions'
import { wheelZoomFactor } from './viewport'

// Zooms a segment map with the wheel, when enabled is set: onZoom is given the point under the pointer, in the
// drawing's units, and the wheel's zoom factor (see wheelZoomFactor). The listener goes on the element given the ref
// this returns, the drawing, as one that isn't passive, since a handler given through React's props can't stop the
// page from scrolling. It always stops it, at a limit and with nothing to zoom too. Without enabled there is no
// listener, and a wheel over the drawing scrolls the page.
export function useViewportWheel(
  enabled: boolean,
  drawing: { width: number; height: number },
  onZoom: (point: Point, factor: number) => void,
) {
  const [element, setElement] = useState<SVGSVGElement | null>(null)
  const latest = useRef({ drawing, onZoom })
  useLayoutEffect(() => {
    latest.current = { drawing, onZoom }
  })

  useEffect(() => {
    if (!enabled || element === null) {
      return
    }
    const listener = (event: WheelEvent) => {
      event.preventDefault()
      const point = drawingPoint(
        { x: event.clientX, y: event.clientY },
        element.getBoundingClientRect(),
        latest.current.drawing,
      )
      if (point !== null) {
        latest.current.onZoom(point, wheelZoomFactor(event))
      }
    }
    element.addEventListener('wheel', listener, {
      passive: false,
    })
    return () => element.removeEventListener('wheel', listener)
  }, [enabled, element])

  return setElement
}
