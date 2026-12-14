import { fireEvent, screen, within } from '@testing-library/react'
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

type At = { clientX: number; clientY: number }

// A pointer on a drawing, by its type ('touch', 'pen' or 'mouse') and id: pressed, moved and lifted at points in the
// form stationAt gives them, as pointer events. A finger is a touch pointer of its own id. Pressed and moving it holds
// the primary button, as a finger or pen on the screen does.
export function pointerOn(
  drawing: HTMLElement,
  pointerType: string,
  pointerId: number,
) {
  const init = (at: At, buttons: number) => ({
    pointerId,
    pointerType,
    button: 0,
    buttons,
    ...at,
  })
  return {
    down: (at: At) => fireEvent.pointerDown(drawing, init(at, 1)),
    move: (at: At) => fireEvent.pointerMove(drawing, init(at, 1)),
    up: (at: At) => fireEvent.pointerUp(drawing, init(at, 0)),
  }
}
