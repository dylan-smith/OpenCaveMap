import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { denseList, mockApi, openSavedSegment, wideScreen } from '../fixtures'
import {
  draggableDrawing,
  highlighted,
  pointerOn,
  stationAt,
} from '../map/fixtures'
import { highlightedRows } from './fixtures'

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

// A point that many units across and down from another, in the form the pointer takes.
function moved(
  from: { clientX: number; clientY: number },
  across: number,
  down: number,
) {
  return { clientX: from.clientX + across, clientY: from.clientY + down }
}

// Stations moved that many units across and down.
function shifted(
  from: { clientX: number; clientY: number }[],
  across: number,
  down: number,
) {
  return from.map((station) => ({
    clientX: expect.closeTo(station.clientX + across) as number,
    clientY: expect.closeTo(station.clientY + down) as number,
  }))
}

// Segment 3 zoomed 2.25 times, with two presses of "Zoom in", which can be panned some way in every direction.
async function openZoomedSegment() {
  const user = userEvent.setup()
  wideScreen()
  mockApi()
  await openSavedSegment()
  await user.click(zoomInButton())
  await user.click(zoomInButton())
}

describe('panning and zooming the segment map by touch in map mode', () => {
  it('pans the zoomed segment map with one finger, as far as it moves', async () => {
    await openZoomedSegment()
    const zoomed = stations()
    const finger = pointerOn(draggableDrawing(3), 'touch', 1)
    const start = { clientX: 200, clientY: 150 }

    finger.down(start)
    finger.move(moved(start, 10, -10))
    finger.move(moved(start, 20, -30))
    finger.up(moved(start, 20, -30))

    expect(stations()).toEqual(shifted(zoomed, 20, -30))
  })

  it('zooms from the fitted view as two fingers spread, about the point between them', async () => {
    wideScreen()
    mockApi()
    await openSavedSegment()
    const fittedSpacing = spacing()
    const drawing = draggableDrawing(3)
    const first = pointerOn(drawing, 'touch', 1)
    const second = pointerOn(drawing, 'touch', 2)
    const between = stationAt(1)

    first.down(moved(between, -10, 0))
    second.down(moved(between, 10, 0))
    first.move(moved(between, -30, 0))
    second.move(moved(between, 30, 0))

    // Segment 3 is narrow: 3 times its width still fits across the drawing, which keeps it centred that way, so only
    // up and down does the station between the fingers stay where it was.
    expect(spacing()).toBeCloseTo(fittedSpacing * 3)
    expect(stationAt(1).clientY).toBeCloseTo(between.clientY)
    expect(fitButton()).toBeEnabled()
  })

  it('pans on from a finger put down on a station, as the drawing takes its capture from the station’s dot', async () => {
    await openZoomedSegment()
    const zoomed = stations()
    const drawing = draggableDrawing(3)
    const dot = screen.getAllByTestId('segment-map-station')[1]
    const station = stationAt(1)

    pointerOn(dot, 'touch', 1).down(station)
    fireEvent.lostPointerCapture(dot, { pointerId: 1, pointerType: 'touch' })
    const finger = pointerOn(drawing, 'touch', 1)
    finger.move(moved(station, 10, 10))
    finger.move(moved(station, 20, -30))

    expect(stations()).toEqual(shifted(zoomed, 20, -30))
  })

  it('pans the segment map as two fingers move together', async () => {
    await openZoomedSegment()
    const zoomed = stations()
    const drawing = draggableDrawing(3)
    const first = pointerOn(drawing, 'touch', 1)
    const second = pointerOn(drawing, 'touch', 2)
    const a = { clientX: 180, clientY: 150 }
    const b = { clientX: 220, clientY: 150 }

    first.down(a)
    second.down(b)
    first.move(moved(a, 20, -30))
    second.move(moved(b, 20, -30))

    expect(stations()).toEqual(shifted(zoomed, 20, -30))
  })

  it('carries on as a one-finger pan, without a jump, when one of two fingers lifts', async () => {
    await openZoomedSegment()
    const drawing = draggableDrawing(3)
    const first = pointerOn(drawing, 'touch', 1)
    const second = pointerOn(drawing, 'touch', 2)
    const a = { clientX: 180, clientY: 150 }
    const b = { clientX: 220, clientY: 150 }
    first.down(a)
    second.down(b)
    second.move(moved(b, 20, 0))
    const pinched = stations()

    second.up(moved(b, 20, 0))
    expect(stations()).toEqual(pinched)
    first.move(moved(a, 0, 10))

    expect(stations()).toEqual(shifted(pinched, 0, 10))
  })

  it('highlights nothing under a finger', async () => {
    await openZoomedSegment()
    const finger = pointerOn(draggableDrawing(3), 'touch', 1)
    const station = stationAt(1)

    finger.down(station)
    finger.move(moved(station, 1, 0))

    expect(highlightedRows()).toEqual([])
    expect(highlighted(3).stations).toEqual([])
  })

  it('leaves touches on the segment map to it in map mode only, and to the page on edit mode’s', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()
    const drawing = () =>
      screen.getByRole('img', { name: 'Segment map of segment 3' })
    expect(drawing()).toHaveStyle({ touchAction: 'none' })

    await user.click(denseList())

    expect(drawing()).not.toHaveStyle({ touchAction: 'none' })
  })
})
