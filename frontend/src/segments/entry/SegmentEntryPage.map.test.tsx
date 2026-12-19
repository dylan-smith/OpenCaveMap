import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { renderAt } from '../../test/renderAt'
import {
  chooseRowAction,
  insertStationAfter,
  mockApi,
  openNewSegment,
  removeStation,
  savedSegment,
  wideScreen,
} from '../fixtures'
import { fill } from '../../test/fill'
import { highlighted, mapDrawing, shotMiddle, stationAt } from '../map/fixtures'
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

  // The dashes themselves are shotDashes' to test.
  // Segment 3's second shot is saved as a jump shot.
  it('draws a jump shot dashed, and redraws it solid or dashed as its type is changed', async () => {
    mockApi()
    renderAt('/projects/7/segments/12')
    await screen.findByRole('heading', { name: 'Segment 3' })
    const dashed = () =>
      screen
        .getAllByTestId('segment-map-shot')
        .map((shot) => shot.hasAttribute('stroke-dasharray'))
    expect(dashed()).toEqual([false, true])

    await chooseRowAction('Shot 3.2', 'Mark as permanent shot')
    expect(dashed()).toEqual([false, false])

    await chooseRowAction('Shot 3.1', 'Mark as jump shot')
    expect(dashed()).toEqual([true, false])
  })

  // The wording for each kind of row is rowText's to test.
  it('names a jump shot in the tooltip of the small segment map in edit mode', async () => {
    const user = userEvent.setup()
    mockApi()
    renderAt('/projects/7/segments/12')
    await screen.findByRole('heading', { name: 'Segment 3' })

    await user.pointer({ target: mapDrawing(3), coords: shotMiddle(1) })

    expect(
      screen.getByText('Shot 3.2 · Jump shot · 8.13 m · 359.5°'),
    ).toBeVisible()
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

  it('finds an end-of-line station under the pointer by its bar, as it does a dot', async () => {
    const user = userEvent.setup()
    const segment = savedSegment()
    mockApi({
      saved: {
        ...segment,
        stations: segment.stations.map((station, index) => ({
          ...station,
          stationType: index === 2 ? 'endOfLine' : 'none',
        })),
      },
    })
    renderAt('/projects/7/segments/12')
    await screen.findByRole('heading', { name: 'Segment 3' })

    await user.pointer({ target: mapDrawing(3), coords: stationAt(2) })

    expect(highlightedRows()).toEqual(['Station 3.2'])
    expect(highlighted(3)).toEqual({ stations: [2], shots: [], shotEnds: 0 })
  })

  it('shows the label and readings of the station or shot the pointer is over on the segment map, until it leaves', async () => {
    const user = userEvent.setup()
    mockApi()
    renderAt('/projects/7/segments/12')
    await screen.findByRole('heading', { name: 'Segment 3' })
    const drawing = mapDrawing(3)

    await user.pointer({ target: drawing, coords: stationAt(2) })
    expect(screen.getByText('Station 3.2 · 7 m')).toBeVisible()

    await user.pointer({ target: drawing, coords: shotMiddle(0) })
    expect(screen.getByText('Shot 3.1 · 30 m · 45°')).toBeVisible()
    await waitFor(() =>
      expect(screen.queryByText('Station 3.2 · 7 m')).not.toBeInTheDocument(),
    )

    await user.unhover(drawing)
    await waitFor(() =>
      expect(
        screen.queryByText('Shot 3.1 · 30 m · 45°'),
      ).not.toBeInTheDocument(),
    )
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
