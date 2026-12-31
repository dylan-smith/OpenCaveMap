import { useEffect, useLayoutEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { drawingPoint } from './pointerTarget'
import type { Point } from './stationPositions'
import { wheelZoomFactor } from './wheelZoom'

// Zooms a segment map with the wheel, when enabled is set: onZoom is given the point under the pointer, in the
// drawing's units, and the wheel's zoom factor (see wheelZoomFactor). The listener goes on map, the element that holds
// the drawing and its buttons, so a wheel over a button zooms too, as one that isn't passive, since a handler given
// through React's props can't stop the page from scrolling. It always stops it, at a limit and with nothing to zoom
// too. The point is found from where the drawing, given the ref this returns, is shown. Without enabled there is no
// listener and no ref, and a wheel over the segment map scrolls the page.
export function useViewportWheel(
  enabled: boolean,
  drawing: { width: number; height: number },
  onZoom: (point: Point, factor: number) => void,
  map: RefObject<HTMLElement | null>,
) {
  const drawingRef = useRef<SVGSVGElement>(null)
  const latest = useRef({ drawing, onZoom })
  useLayoutEffect(() => {
    latest.current = { drawing, onZoom }
  })

  useEffect(() => {
    const element = map.current
    if (!enabled || element === null) {
      return
    }
    const listener = (event: WheelEvent) => {
      event.preventDefault()
      const shown = drawingRef.current
      const point =
        shown === null
          ? null
          : drawingPoint(
              { x: event.clientX, y: event.clientY },
              shown.getBoundingClientRect(),
              latest.current.drawing,
            )
      if (point !== null) {
        latest.current.onZoom(point, wheelZoomFactor(event))
      }
    }
    element.addEventListener('wheel', listener, { passive: false })
    return () => element.removeEventListener('wheel', listener)
  }, [enabled, map])

  return enabled ? drawingRef : undefined
}
