import { screen, within } from '@testing-library/react'
import { vi } from 'vitest'

function segmentMap(segmentNumber: number) {
  return screen.getByRole('img', {
    name: `Segment map of segment ${segmentNumber}`,
  })
}

// Which stations and shots the segment map highlights, by their position along the segment, and how many stations it
// rings as the ends of a highlighted shot.
export function highlighted(segmentNumber: number) {
  const map = within(segmentMap(segmentNumber))
  const indexes = (elements: HTMLElement[]) =>
    elements.flatMap((element, index) =>
      element.hasAttribute('data-highlighted') ? [index] : [],
    )
  return {
    stations: indexes(map.queryAllByTestId('segment-map-station')),
    shots: indexes(map.queryAllByTestId('segment-map-shot')),
    shotEnds: map.queryAllByTestId('segment-map-shot-end').length,
  }
}

// The segment map's drawing, shown at its own size at the page's corner, as the test environment lays nothing out.
export function mapDrawing(segmentNumber: number) {
  const drawing = segmentMap(segmentNumber)
  vi.spyOn(drawing, 'getBoundingClientRect').mockReturnValue(
    DOMRect.fromRect({ x: 0, y: 0, width: 400, height: 300 }),
  )
  return drawing
}

// Where the segment map draws a station, and the middle of a shot, in the drawing's units.
export function stationAt(index: number) {
  const station = screen.getAllByTestId('segment-map-station')[index]
  return {
    clientX: Number(station.getAttribute('cx')),
    clientY: Number(station.getAttribute('cy')),
  }
}

// Where the segment map draws every station, in the drawing's units.
export function stations() {
  return screen
    .getAllByTestId('segment-map-station')
    .map((_, index) => stationAt(index))
}

// How far apart the segment map draws the first two stations.
export function spacing() {
  const [first, second] = stations()
  return Math.hypot(
    second.clientX - first.clientX,
    second.clientY - first.clientY,
  )
}

export function shotMiddle(index: number) {
  const shot = screen.getAllByTestId('segment-map-shot')[index]
  const at = (name: string) => Number(shot.getAttribute(name))
  return {
    clientX: (at('x1') + at('x2')) / 2,
    clientY: (at('y1') + at('y2')) / 2,
  }
}

// The segment map's drawing as mapDrawing gives it, able to capture the pointer for a drag. The test environment has no
// pointer capture, and with nothing laid out there is nowhere outside the drawing for it to matter.
export function draggableDrawing(segmentNumber: number) {
  const drawing = mapDrawing(segmentNumber)
  drawing.setPointerCapture = vi.fn()
  return drawing
}
