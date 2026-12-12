import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { renderAt } from '../../test/renderAt'
import {
  denseList,
  mockApi,
  openNewSegment,
  openSavedSegment,
  smallMap,
  wideScreen,
} from '../fixtures'
import { mapDrawing, stationAt } from '../map/fixtures'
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
  it('shows the buttons over the segment map, with only "Zoom in" enabled at the fitted view', async () => {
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

  it('gives the thumbnails in the segment list no buttons', async () => {
    wideScreen()
    mockApi()
    renderAt('/projects/7')

    const list = await screen.findByRole('list', { name: 'Segments' })

    expect(
      within(list).getAllByTestId('segment-map-station').length,
    ).toBeGreaterThan(0)
    expect(
      within(list).queryByRole('button', { name: 'Zoom in' }),
    ).not.toBeInTheDocument()
  })
})
