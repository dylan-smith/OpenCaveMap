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
} from '../fixtures'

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

  it('labels the stations and shows a scale bar in the segment’s unit system', async () => {
    mockApi()

    renderAt('/projects/7/segments/12')
    await screen.findByRole('heading', { name: 'Segment 3' })

    const map = within(
      screen.getByRole('img', { name: 'Segment map of segment 3' }),
    )
    expect(
      map.getAllByTestId('segment-map-label').map((label) => label.textContent),
    ).toEqual(['3.0', '3.1', '3.2'])
    expect(map.getByTestId('segment-map-scale-bar')).toHaveTextContent(
      /^\d+(\.\d+)? m$/,
    )
  })

  it('draws a new segment’s first station alone, and its first shot once its readings are typed', async () => {
    const user = userEvent.setup()
    mockApi()
    await openNewSegment()

    expect(drawn(4)).toEqual({ stations: 1, shots: 0 })

    await user.type(screen.getByLabelText('Station 4.0 depth (m)'), '3')
    await user.type(screen.getByLabelText('Shot 4.1 distance (m)'), '10')
    await user.type(screen.getByLabelText('Shot 4.1 azimuth (°)'), '90')
    expect(drawn(4)).toEqual({ stations: 1, shots: 0 })

    await user.type(screen.getByLabelText('Station 4.1 depth (m)'), '5')
    expect(drawn(4)).toEqual({ stations: 2, shots: 1 })
  })

  it('stops at a reading that isn’t a number, and carries on when it is corrected', async () => {
    const user = userEvent.setup()
    mockApi()
    renderAt('/projects/7/segments/12')
    await screen.findByRole('heading', { name: 'Segment 3' })
    const azimuth = screen.getByLabelText('Shot 3.2 azimuth (°)')

    await user.clear(azimuth)
    await user.type(azimuth, '35O')
    expect(drawn(3)).toEqual({ stations: 2, shots: 1 })

    await user.clear(azimuth)
    await user.type(azimuth, '350')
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
})
