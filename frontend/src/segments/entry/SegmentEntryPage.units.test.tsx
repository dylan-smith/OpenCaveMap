import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { jsonResponse } from '../../test/mockFetch'
import { renderAt } from '../../test/renderAt'
import {
  blankSegment,
  mockApi,
  openNewSegment,
  savedSegment,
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

describe('unit system on the segment entry screen', () => {
  it('shows feet on the depth and distance fields of a segment in imperial, and not on azimuths', async () => {
    mockApi({ blank: blankSegment('imperial') })

    await openNewSegment()

    expect(screen.getAllByLabelText('Depth (ft)')).toHaveLength(2)
    expect(screen.getByLabelText('Distance (ft)')).toBeInTheDocument()
    expect(screen.getByLabelText('Azimuth (°)')).toBeInTheDocument()
    expect(screen.queryByLabelText(/\(m\)/)).not.toBeInTheDocument()
    for (const name of [
      'Station 4.0 depth (ft)',
      'Shot 4.1 distance (ft)',
      'Shot 4.1 azimuth (°)',
      'Station 4.1 depth (ft)',
    ]) {
      expect(screen.getByRole('textbox', { name })).toBeInTheDocument()
    }
  })

  it('shows metres on the depth and distance fields of a segment in metric', async () => {
    mockApi()

    await openNewSegment()

    expect(screen.getAllByLabelText('Depth (m)')).toHaveLength(2)
    expect(screen.getByLabelText('Distance (m)')).toBeInTheDocument()
    expect(screen.queryByLabelText(/\(ft\)/)).not.toBeInTheDocument()
  })

  it('sends the unit system the segment came in with, as typed, without converting', async () => {
    const user = userEvent.setup()
    let created: { unitSystem?: unknown; shots?: unknown } | undefined
    mockApi({
      blank: blankSegment('imperial'),
      onCreate: (body) => {
        created = body as typeof created
        return Promise.resolve(jsonResponse({}, 201))
      },
    })
    await openNewSegment()

    await fill(user, screen.getByLabelText('Station 4.0 depth (ft)'), '10')
    await fill(user, screen.getByLabelText('Shot 4.1 distance (ft)'), '30')
    await fill(user, screen.getByLabelText('Shot 4.1 azimuth (°)'), '90')
    await fill(user, screen.getByLabelText('Station 4.1 depth (ft)'), '20')
    await user.click(screen.getByRole('button', { name: 'Save segment' }))

    await screen.findByRole('heading', { name: 'Crystal Cave' })
    expect(created?.unitSystem).toBe('imperial')
    expect(created?.shots).toEqual([
      {
        id: null,
        distance: 30,
        azimuth: 90,
        type: 'permanent',
        note: '',
        unsurveyedLines: [],
        lineMarkers: [],
      },
    ])
  })

  it('sends a reopened segment back in the unit system it was shown in, even if the project has changed since', async () => {
    const user = userEvent.setup()
    let replaced: { unitSystem?: unknown } | undefined
    mockApi({
      saved: savedSegment('imperial'),
      onReplace: (body) => {
        replaced = body as typeof replaced
        return Promise.resolve(jsonResponse(savedSegment()))
      },
    })
    renderAt('/projects/7/segments/12')
    await screen.findByRole('heading', { name: 'Segment 3' })

    await user.click(screen.getByRole('button', { name: 'Save segment' }))

    await screen.findByRole('heading', { name: 'Crystal Cave' })
    expect(replaced?.unitSystem).toBe('imperial')
  })
})
