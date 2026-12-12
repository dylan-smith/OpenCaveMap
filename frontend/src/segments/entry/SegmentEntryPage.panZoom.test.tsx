import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import {
  denseList,
  mockApi,
  openNewSegment,
  openSavedSegment,
  smallMap,
  wideScreen,
} from '../fixtures'
import {
  draggableDrawing,
  highlighted,
  mapDrawing,
  pointerOn,
  stationAt,
} from '../map/fixtures'
import { highlightedRows, row } from './fixtures'

vi.mock('../../telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

beforeEach(() => {
  setSession({ token: 'test:Tester', name: 'Tester', provider: 'test' })
})

afterEach(() => {
  act(() => setSession(null))
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

const zoomInButton = () => screen.getByRole('button', { name: 'Zoom in' })
const zoomOutButton = () => screen.getByRole('button', { name: 'Zoom out' })
const fitButton = () => screen.getByRole('button', { name: 'Fit to view' })

// Where the segment map draws every station, in the drawing's units.
function stations() {
  return screen
    .getAllByTestId('segment-map-station')
    .map((_, index) => stationAt(index))
}

// How far apart the segment map draws the first two stations.
function spacing() {
  const [first, second] = stations()
  return Math.hypot(
    second.clientX - first.clientX,
    second.clientY - first.clientY,
  )
}

describe('zooming the segment map in map mode', () => {
  it('shows the buttons over the segment map, with only "Zoom in" enabled at the fitted view, each reached with Tab', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()

    const map = screen.getByRole('img', { name: 'Segment map of segment 3' })
    for (const button of [zoomInButton(), zoomOutButton(), fitButton()]) {
      expect(map).not.toContainElement(button)
    }
    expect(zoomInButton()).toBeEnabled()
    expect(zoomOutButton()).toBeDisabled()
    expect(fitButton()).toBeDisabled()

    // The Tab stops after the dense list's buttons, once a press of "Zoom in" has enabled the other two.
    screen.getByRole('button', { name: 'Delete segment' }).focus()
    await user.tab()
    expect(zoomInButton()).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.tab()
    expect(zoomOutButton()).toHaveFocus()
    await user.tab()
    expect(fitButton()).toHaveFocus()
  })

  it('spreads the stations 1.5 times with "Zoom in", and brings them back with "Zoom out" and "Fit to view"', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()
    const fitted = stations()
    const fittedSpacing = spacing()

    await user.click(zoomInButton())
    expect(spacing()).toBeCloseTo(fittedSpacing * 1.5)
    expect(zoomOutButton()).toBeEnabled()
    expect(fitButton()).toBeEnabled()

    await user.click(zoomOutButton())
    expect(stations()).toEqual(fitted)
    expect(zoomOutButton()).toBeDisabled()

    await user.click(zoomInButton())
    await user.click(zoomInButton())
    await user.click(fitButton())
    expect(stations()).toEqual(fitted)
    expect(fitButton()).toBeDisabled()
  })

  it('disables "Zoom in" at 50 times the fitted view', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()
    const fittedSpacing = spacing()

    // 1.5 to the ninth is under 50, and to the tenth over it.
    for (let press = 0; press < 10; press += 1) {
      await user.click(zoomInButton())
    }

    expect(zoomInButton()).toBeDisabled()
    expect(spacing()).toBeCloseTo(fittedSpacing * 50)
  })

  it('highlights the row of a station pointed at on the zoomed segment map', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()
    await user.click(zoomInButton())
    const drawing = mapDrawing(3)

    await user.pointer({ target: drawing, coords: stationAt(1) })

    expect(highlightedRows()).toEqual(['Station 3.1'])
  })

  it('leaves the segment map where it is when a row is pointed at in the dense list', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()
    for (let press = 0; press < 5; press += 1) {
      await user.click(zoomInButton())
    }
    const zoomed = stations()

    await user.hover(row('Station 3.2'))

    expect(stations()).toEqual(zoomed)
  })

  it('shows the segment map fitted again after a switch to edit mode, whose small segment map has no buttons, and back', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()
    const fitted = stations()
    await user.click(zoomInButton())

    await user.click(denseList())
    expect(
      screen.queryByRole('button', { name: 'Zoom in' }),
    ).not.toBeInTheDocument()
    await user.click(smallMap())

    expect(stations()).toEqual(fitted)
    expect(fitButton()).toBeDisabled()
  })

  it('keeps the zoom when the segment map is resized', async () => {
    const user = userEvent.setup()
    // The segment map's box is measured as it changes size, which the test environment doesn't lay out or report.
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
    const resize = (width: number, height: number) =>
      act(() =>
        observers.forEach((callback) =>
          callback(
            [{ contentRect: { width, height } } as ResizeObserverEntry],
            {} as ResizeObserver,
          ),
        ),
      )
    wideScreen()
    mockApi()
    await openSavedSegment()
    resize(400, 300)
    await user.click(zoomInButton())

    resize(800, 500)
    const zoomedSpacing = spacing()
    await user.click(fitButton())

    expect(zoomedSpacing).toBeCloseTo(spacing() * 1.5)
  })

  it('shows the buttons disabled for a segment with only one station that can be placed', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openNewSegment()

    await user.click(smallMap())

    expect(zoomInButton()).toBeDisabled()
    expect(zoomOutButton()).toBeDisabled()
    expect(fitButton()).toBeDisabled()
  })
})

// Segment 3 is taller than it is wide. Zoomed 2.25 times, with two presses of "Zoom in", it is larger than the drawing
// both ways, and can be panned some way in every direction.
async function openZoomedSegment(user: ReturnType<typeof userEvent.setup>) {
  wideScreen()
  mockApi()
  await openSavedSegment()
  await user.click(zoomInButton())
  await user.click(zoomInButton())
}

// A point that many units across and down from another, in the form the pointer takes.
function moved(
  from: { clientX: number; clientY: number },
  across: number,
  down: number,
) {
  return { clientX: from.clientX + across, clientY: from.clientY + down }
}

describe('panning the segment map in map mode', () => {
  it('pans the zoomed segment map by the distance dragged, and "Fit to view" brings it back', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()
    const fitted = stations()
    await user.click(zoomInButton())
    await user.click(zoomInButton())
    const zoomed = stations()
    const drawing = draggableDrawing(3)
    const start = { clientX: 200, clientY: 150 }

    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: start },
      { coords: moved(start, 10, -10) },
      { coords: moved(start, 20, -30) },
      { keys: '[/MouseLeft]' },
    ])

    expect(stations()).toEqual(
      zoomed.map((station) => ({
        clientX: expect.closeTo(station.clientX + 20) as number,
        clientY: expect.closeTo(station.clientY - 30) as number,
      })),
    )
    // A pen drags as the mouse does.
    const pen = pointerOn(drawing, 'pen', 2)
    pen.down(start)
    pen.move(moved(start, -20, 30))
    pen.up(moved(start, -20, 30))
    expect(stations()).toEqual(
      zoomed.map((station) => ({
        clientX: expect.closeTo(station.clientX) as number,
        clientY: expect.closeTo(station.clientY) as number,
      })),
    )
    expect(fitButton()).toBeEnabled()
    await user.click(fitButton())
    expect(stations()).toEqual(fitted)
  })

  it('reports no hover during a drag, and hover again on the next move after it', async () => {
    const user = userEvent.setup()
    await openZoomedSegment(user)
    const drawing = draggableDrawing(3)
    const station = stationAt(1)
    await user.pointer({ target: drawing, coords: station })
    expect(highlightedRows()).toEqual(['Station 3.1'])

    // The station moves with the pointer, which stays over it.
    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: station },
      { coords: moved(station, 0, 10) },
    ])
    expect(highlightedRows()).toEqual([])
    expect(highlighted(3).stations).toEqual([])
    await user.pointer([
      { coords: moved(station, 0, 20) },
      { keys: '[/MouseLeft]' },
    ])
    expect(highlightedRows()).toEqual([])

    await user.pointer({ coords: moved(station, 1, 20) })
    expect(highlightedRows()).toEqual(['Station 3.1'])
  })

  it('leaves the view and the highlight as they are after a click, and a movement under 4 pixels with the button down', async () => {
    const user = userEvent.setup()
    await openZoomedSegment(user)
    const zoomed = stations()
    const drawing = draggableDrawing(3)
    const station = stationAt(1)
    await user.pointer({ target: drawing, coords: station })

    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: station },
      { coords: moved(station, 3, 0) },
      { keys: '[/MouseLeft]' },
    ])

    expect(stations()).toEqual(zoomed)
    expect(highlightedRows()).toEqual(['Station 3.1'])
  })

  it('shows a grab cursor over the segment map once it is zoomed, and a grabbing one during a drag', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()
    const drawing = draggableDrawing(3)
    expect(drawing).not.toHaveStyle({ cursor: 'grab' })

    await user.click(zoomInButton())
    expect(drawing).toHaveStyle({ cursor: 'grab' })
    const start = { clientX: 200, clientY: 150 }
    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: start },
      { coords: moved(start, 0, 10) },
    ])
    expect(drawing).toHaveStyle({ cursor: 'grabbing' })
    await user.pointer({ keys: '[/MouseLeft]' })
    expect(drawing).toHaveStyle({ cursor: 'grab' })
  })

  it('keeps a zoom made during a drag, and pans on from it', async () => {
    const user = userEvent.setup()
    await openZoomedSegment(user)
    const drawing = draggableDrawing(3)
    const start = { clientX: 200, clientY: 150 }
    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: start },
      { coords: moved(start, 0, 10) },
    ])

    act(() => zoomInButton().focus())
    await user.keyboard('{Enter}')
    const zoomed = stations()
    const zoomedSpacing = spacing()
    // The drag starts again from where the pointer is when it next moves.
    await user.pointer({ coords: moved(start, 0, 15) })
    await user.pointer({ coords: moved(start, 0, 25) })

    expect(spacing()).toBeCloseTo(zoomedSpacing)
    expect(stations()).toEqual(
      zoomed.map((station) => ({
        clientX: expect.closeTo(station.clientX) as number,
        clientY: expect.closeTo(station.clientY + 10) as number,
      })),
    )
  })
})
