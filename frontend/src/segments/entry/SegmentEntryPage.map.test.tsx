import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { renderAt } from '../../test/renderAt'
import {
  insertStationAfter,
  mockApi,
  openNewSegment,
  removeStation,
  wideScreen,
} from '../fixtures'
import { fill } from '../../test/fill'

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

// How many stations and shots the segment map draws. Where it draws them is the position maths' to test.
function drawn(segmentNumber: number) {
  const map = within(
    screen.getByRole('img', {
      name: `Segment map of segment ${segmentNumber}`,
    }),
  )
  return {
    stations: map.queryAllByTestId('segment-map-station').length,
    shots: map.queryAllByTestId('segment-map-shot').length,
  }
}

// Which stations and shots the segment map highlights, by their position along the segment, and how many stations it
// rings as the ends of a highlighted shot.
function highlighted(segmentNumber: number) {
  const map = within(
    screen.getByRole('img', {
      name: `Segment map of segment ${segmentNumber}`,
    }),
  )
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

// The station and shot rows of the form, and the labels of the ones highlighted.
function rows() {
  return screen.getAllByTestId('segment-row')
}

function row(label: string) {
  const found = rows().find((element) => within(element).queryByText(label))
  if (!found) {
    throw new Error(`No row ${label}`)
  }
  return found
}

function highlightedRows() {
  return rows()
    .filter((element) => element.hasAttribute('data-highlighted'))
    .map((element) => within(element).getByText(/^(Station|Shot) /).textContent)
}

// The segment map's drawing, shown at its own size at the page's corner, as the test environment lays nothing out.
function mapDrawing(segmentNumber: number) {
  const drawing = screen.getByRole('img', {
    name: `Segment map of segment ${segmentNumber}`,
  })
  vi.spyOn(drawing, 'getBoundingClientRect').mockReturnValue(
    DOMRect.fromRect({ x: 0, y: 0, width: 400, height: 300 }),
  )
  return drawing
}

// Where the segment map draws a station, and the middle of a shot, in the drawing's units.
function stationAt(index: number) {
  const station = screen.getAllByTestId('segment-map-station')[index]
  return {
    clientX: Number(station.getAttribute('cx')),
    clientY: Number(station.getAttribute('cy')),
  }
}

function shotMiddle(index: number) {
  const shot = screen.getAllByTestId('segment-map-shot')[index]
  const at = (name: string) => Number(shot.getAttribute(name))
  return {
    clientX: (at('x1') + at('x2')) / 2,
    clientY: (at('y1') + at('y2')) / 2,
  }
}

describe('segment map on the segment entry screen', () => {
  it('draws every station and shot of a saved segment', async () => {
    mockApi()

    renderAt('/projects/7/segments/12')
    await screen.findByRole('heading', { name: 'Segment 3' })

    expect(drawn(3)).toEqual({ stations: 3, shots: 2 })
  })

  it('draws a new segment’s first station alone, and its first shot once its readings are typed', async () => {
    const user = userEvent.setup()
    mockApi()
    await openNewSegment()

    expect(drawn(4)).toEqual({ stations: 1, shots: 0 })

    await fill(user, screen.getByLabelText('Station 4.0 depth (m)'), '3')
    await fill(user, screen.getByLabelText('Shot 4.1 distance (m)'), '10')
    await fill(user, screen.getByLabelText('Shot 4.1 azimuth (°)'), '90')
    expect(drawn(4)).toEqual({ stations: 1, shots: 0 })

    await fill(user, screen.getByLabelText('Station 4.1 depth (m)'), '5')
    expect(drawn(4)).toEqual({ stations: 2, shots: 1 })
  })

  it('stops at a reading that isn’t a number, and carries on when it is corrected', async () => {
    const user = userEvent.setup()
    mockApi()
    renderAt('/projects/7/segments/12')
    await screen.findByRole('heading', { name: 'Segment 3' })
    const azimuth = screen.getByLabelText('Shot 3.2 azimuth (°)')

    await fill(user, azimuth, '35O')
    expect(drawn(3)).toEqual({ stations: 2, shots: 1 })

    await fill(user, azimuth, '350')
    expect(drawn(3)).toEqual({ stations: 3, shots: 2 })
  })

  it('redraws when a station is inserted or removed', async () => {
    mockApi()
    renderAt('/projects/7/segments/12')
    await screen.findByRole('heading', { name: 'Segment 3' })

    await removeStation('Station 3.2')
    expect(drawn(3)).toEqual({ stations: 2, shots: 1 })

    // The new station has no depth yet, so the shot to it can't be placed.
    await insertStationAfter('Station 3.0')
    expect(drawn(3)).toEqual({ stations: 1, shots: 0 })
  })

  // A shot's ends are ringed too, so a shot of no length, hidden under its stations' dots, still shows.
  it('highlights the station or shot whose row has focus, and nothing when no row has', async () => {
    const user = userEvent.setup()
    mockApi()
    renderAt('/projects/7/segments/12')
    await screen.findByRole('heading', { name: 'Segment 3' })
    const none = { stations: [], shots: [], shotEnds: 0 }
    expect(highlighted(3)).toEqual(none)

    await user.click(screen.getByLabelText('Station 3.1 depth (m)'))
    expect(highlighted(3)).toEqual({ stations: [1], shots: [], shotEnds: 0 })

    await user.click(screen.getByLabelText('Shot 3.2 note'))
    expect(highlighted(3)).toEqual({ stations: [], shots: [1], shotEnds: 2 })

    await user.click(screen.getByLabelText('Name'))
    expect(highlighted(3)).toEqual(none)
  })

  it('highlights nothing for a row past the first shot that can’t be placed', async () => {
    const user = userEvent.setup()
    mockApi()
    renderAt('/projects/7/segments/12')
    await screen.findByRole('heading', { name: 'Segment 3' })

    await user.clear(screen.getByLabelText('Shot 3.1 azimuth (°)'))
    await user.click(screen.getByLabelText('Station 3.2 depth (m)'))
    expect(highlighted(3)).toEqual({ stations: [], shots: [], shotEnds: 0 })
  })

  it('highlights the row of the station or shot the pointer is over on the segment map, and on the map', async () => {
    const user = userEvent.setup()
    mockApi()
    renderAt('/projects/7/segments/12')
    await screen.findByRole('heading', { name: 'Segment 3' })
    const drawing = mapDrawing(3)

    await user.pointer({ target: drawing, coords: stationAt(2) })
    expect(highlightedRows()).toEqual(['Station 3.2'])
    expect(highlighted(3)).toEqual({ stations: [2], shots: [], shotEnds: 0 })

    await user.pointer({ target: drawing, coords: shotMiddle(0) })
    expect(highlightedRows()).toEqual(['Shot 3.1'])
    expect(highlighted(3)).toEqual({ stations: [], shots: [0], shotEnds: 2 })

    await user.unhover(drawing)
    expect(highlightedRows()).toEqual([])
    expect(highlighted(3)).toEqual({ stations: [], shots: [], shotEnds: 0 })
  })

  it('highlights the row the pointer is over, and its station or shot, in place of the focused row', async () => {
    const user = userEvent.setup()
    mockApi()
    renderAt('/projects/7/segments/12')
    await screen.findByRole('heading', { name: 'Segment 3' })

    await user.click(screen.getByLabelText('Station 3.1 depth (m)'))
    expect(highlightedRows()).toEqual(['Station 3.1'])

    await user.hover(row('Shot 3.2'))
    expect(highlightedRows()).toEqual(['Shot 3.2'])
    expect(highlighted(3)).toEqual({ stations: [], shots: [1], shotEnds: 2 })

    await user.unhover(row('Shot 3.2'))
    expect(highlightedRows()).toEqual(['Station 3.1'])
    expect(highlighted(3)).toEqual({ stations: [1], shots: [], shotEnds: 0 })
  })

  // The small segment map is gone from under the pointer in map mode, so it never reports the pointer leaving.
  it('highlights nothing on returning to edit mode after enlarging the segment map with the pointer over a station', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openNewSegment()
    await fill(user, screen.getByLabelText('Station 4.0 depth (m)'), '3')
    const enlarge = screen.getByRole('button', { name: 'Enlarge segment map' })

    act(() => enlarge.focus())
    await user.pointer({ target: mapDrawing(4), coords: stationAt(0) })
    expect(highlightedRows()).toEqual(['Station 4.0'])

    await user.keyboard('{Enter}')
    await user.keyboard('{Escape}')
    expect(highlightedRows()).toEqual([])
  })
})
