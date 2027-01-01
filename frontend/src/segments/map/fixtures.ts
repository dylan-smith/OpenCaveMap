import { act, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, vi } from 'vitest'
import { mockApi, openSavedSegment, wideScreen } from '../fixtures'

function segmentMap(segmentNumber: number) {
  return screen.getByRole('img', {
    name: `Segment map of segment ${segmentNumber}`,
  })
}

// Which stations and shots the segment map highlights, by their position along the segment, and how many stations it
// rings as the ends of a highlighted shot.
export function highlighted(segmentNumber: number) {
  return highlightedIn(segmentMap(segmentNumber))
}

// The same for a map's drawing of any kind, counting every station and shot drawn on it in turn.
export function highlightedIn(drawing: HTMLElement) {
  const map = within(drawing)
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

// Where the segment map draws a station, by the centre of its dot or of its end-of-line bar, and the middle of a shot,
// in the drawing's units.
export function stationAt(index: number) {
  const station = screen.getAllByTestId('segment-map-station')[index]
  const at = (name: string) => Number(station.getAttribute(name))
  return station.hasAttribute('data-end-of-line')
    ? { clientX: (at('x1') + at('x2')) / 2, clientY: (at('y1') + at('y2')) / 2 }
    : { clientX: at('cx'), clientY: at('cy') }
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
  return alongShot(index, 0.5)
}

// The point a fraction along a shot the segment map draws, in the form the pointer takes.
export function alongShot(index: number, fraction: number) {
  const shot = screen.getAllByTestId('segment-map-shot')[index]
  const at = (name: string) => Number(shot.getAttribute(name))
  return {
    clientX: at('x1') + fraction * (at('x2') - at('x1')),
    clientY: at('y1') + fraction * (at('y2') - at('y1')),
  }
}

// Where the segment map draws each open water disc, by the centre it shares with its station's dot, in the form the
// pointer takes, so it compares with stationAt.
export function openWaterDiscs() {
  return screen.queryAllByTestId('segment-map-open-water').map((disc) => ({
    clientX: Number(disc.getAttribute('cx')),
    clientY: Number(disc.getAttribute('cy')),
  }))
}

// Where the segment map draws the label beside each station whose type has one, as a T's "T", by the label's middle,
// in the drawing's units.
export function stationLabels() {
  return screen.queryAllByTestId('segment-map-station-label').map((label) => ({
    x: Number(label.getAttribute('x')),
    y: Number(label.getAttribute('y')),
  }))
}

// The arrows the segment map draws. While a menu or panel is open the rest of the screen is hidden from assistive
// technology, so they are found by test id.
export const arrows = () => screen.queryAllByTestId('segment-map-arrow')

// The cookies the segment map draws, found as arrows are.
export const cookies = () => screen.queryAllByTestId('segment-map-cookie')

// The REMs the segment map draws, found as arrows are.
export const rems = () => screen.queryAllByTestId('segment-map-rem')

// Where the segment map draws a line marker, in the form the pointer takes, and its rotation in degrees.
export function lineMarkerPlace(drawn: Element) {
  const [x, y, rotation] = /translate\(([^ ]+) ([^)]+)\) rotate\(([^)]+)\)/
    .exec(drawn.getAttribute('transform') ?? '')
    ?.slice(1)
    .map(Number) ?? [NaN, NaN, NaN]
  return { clientX: x, clientY: y, rotation }
}

// Where the segment map draws the first arrow, in the form the pointer takes.
export function arrowAt() {
  const { clientX, clientY } = lineMarkerPlace(arrows()[0])
  return { clientX, clientY }
}

// The unsurveyed lines the segment map draws, found by test id as arrows are.
export const unsurveyedLines = () =>
  screen.queryAllByTestId('segment-map-unsurveyed-line')

// Where the segment map draws the first unsurveyed line's stub, from its start to its far end, in the form the pointer
// takes.
export function unsurveyedLineStub() {
  const stub = unsurveyedLines()[0]
  const at = (name: string) => Number(stub.getAttribute(name))
  return {
    start: { clientX: at('x1'), clientY: at('y1') },
    end: { clientX: at('x2'), clientY: at('y2') },
  }
}

// The middle of that stub.
export function unsurveyedLineMiddle() {
  const { start, end } = unsurveyedLineStub()
  return {
    clientX: (start.clientX + end.clientX) / 2,
    clientY: (start.clientY + end.clientY) / 2,
  }
}

// What the guide says while an unsurveyed line is placed or dragged, or undefined for nothing.
export const placingGuideShown = () =>
  screen.queryByTestId('segment-map-placing-text')?.textContent

// The segment map's drawing as mapDrawing gives it, able to capture the pointer for a drag. The test environment has no
// pointer capture, and with nothing laid out there is nowhere outside the drawing for it to matter.
export function draggableDrawing(segmentNumber: number) {
  const drawing = mapDrawing(segmentNumber)
  drawing.setPointerCapture = vi.fn()
  return drawing
}

type At = { clientX: number; clientY: number }

// A point that many units across and down from another, in the form the pointer takes.
export function moved(from: At, across: number, down: number) {
  return { clientX: from.clientX + across, clientY: from.clientY + down }
}

// Stations moved that many units across and down, to the nearest part of a unit.
export function shifted(from: At[], across: number, down: number) {
  return from.map((station) => ({
    clientX: expect.closeTo(station.clientX + across) as number,
    clientY: expect.closeTo(station.clientY + down) as number,
  }))
}

// The segment map's buttons in map mode.
export const zoomInButton = () =>
  screen.getByRole('button', { name: 'Zoom in' })
export const zoomOutButton = () =>
  screen.getByRole('button', { name: 'Zoom out' })
export const fitButton = () =>
  screen.getByRole('button', { name: 'Fit to view' })

// Saved segment 3 in map mode, zoomed 2.25 times with two presses of "Zoom in". It is taller than it is wide, and
// zoomed so it is larger than the drawing both ways.
export async function openZoomedSegment(user = userEvent.setup()) {
  wideScreen()
  mockApi()
  await openSavedSegment()
  await user.click(zoomInButton())
  await user.click(zoomInButton())
}

// The segment map's box is measured as it changes size, which the test environment doesn't lay out or report. This
// stands in for the browser's measuring for the rest of the test: resize reports the box at a new size.
export function observedResizes() {
  const observers: ResizeObserverCallback[] = []
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: ResizeObserverCallback) {
        observers.push(callback)
      }
      observe() {}
      disconnect() {}
    },
  )
  return {
    resize: (width: number, height: number) =>
      act(() =>
        observers.forEach((callback) =>
          callback(
            [{ contentRect: { width, height } } as ResizeObserverEntry],
            {} as ResizeObserver,
          ),
        ),
      ),
  }
}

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
