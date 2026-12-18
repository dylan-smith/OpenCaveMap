import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { trackEvent, trackException } from '../../telemetry'
import {
  jsonResponse,
  mockFetch,
  unreachable,
  unreachableMessage,
} from '../../test/mockFetch'
import { renderAt } from '../../test/renderAt'
import { mockApi, project, savedSegments } from '../fixtures'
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

describe('project page segments', () => {
  // What a row's title and details say is in segmentList.test.ts.
  it('lists each segment with its title and details', async () => {
    mockApi()

    renderAt('/projects/7')

    const list = await screen.findByRole('list', { name: 'Segments' })
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[0]).toHaveTextContent('Segment 3 · Side passage')
    expect(items[0]).toHaveTextContent('2026-11-21 · 4 stations · 15.5 m')
  })

  it('draws each segment’s map in its row’s link, with its open water and its end of line, hidden from assistive technology and with no zoom buttons', async () => {
    mockApi()

    renderAt('/projects/7')

    const list = await screen.findByRole('list', { name: 'Segments' })
    const row = within(list).getByRole('link', { name: /Segment 3/ })
    // A dot for each station, but a bar for the end of line.
    expect(
      within(row)
        .getAllByTestId('segment-map-station')
        .map((station) => station.tagName),
    ).toEqual(['circle', 'circle', 'circle', 'line'])
    expect(within(row).getAllByTestId('segment-map-open-water')).toHaveLength(1)
    expect(within(row).queryByRole('img')).not.toBeInTheDocument()
    expect(
      within(list).queryByRole('button', { name: 'Zoom in' }),
    ).not.toBeInTheDocument()
  })

  it('says when the project has no segments yet', async () => {
    mockApi({ segments: [] })

    renderAt('/projects/7')

    expect(await screen.findByText('No segments yet.')).toBeInTheDocument()
  })

  it('links to the entry screen to add a segment', async () => {
    mockApi()

    renderAt('/projects/7')

    expect(
      await screen.findByRole('link', { name: 'Add segment' }),
    ).toHaveAttribute('href', '/projects/7/segments/new')
  })

  it('opens a segment from its row in the list', async () => {
    const user = userEvent.setup()
    mockApi()
    renderAt('/projects/7')
    const list = await screen.findByRole('list', { name: 'Segments' })

    const row = within(list).getByRole('link', { name: /Segment 3/ })
    expect(row).toHaveAttribute('href', '/projects/7/segments/12')
    expect(
      within(list).getByRole('link', { name: /Segment 1/ }),
    ).toHaveAttribute('href', '/projects/7/segments/10')
    await user.click(row)

    expect(
      await screen.findByRole('heading', { name: 'Segment 3' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Station 3.1 depth (m)')).toHaveValue('12.35')
  })

  it('shows a message when the segments cannot be loaded', async () => {
    mockFetch((url) =>
      url.endsWith('/segments')
        ? unreachable()
        : Promise.resolve(jsonResponse(project)),
    )

    renderAt('/projects/7')

    expect(await screen.findByText(unreachableMessage)).toBeInTheDocument()
  })
})

describe('unit system toggle', () => {
  // savedSegments' total lengths and unit system as the API lists them once the project is imperial, in feet,
  // unrounded. Their readings are left in metres, as no test here looks at the thumbnails.
  const segmentsInFeet = [
    {
      ...savedSegments[0],
      totalLength: 50.86614173228346,
      unitSystem: 'imperial',
    },
    {
      ...savedSegments[1],
      totalLength: 98.42519685039369,
      unitSystem: 'imperial',
    },
  ]

  it('shows the project’s unit system on a Metric / Imperial toggle', async () => {
    mockApi()

    renderAt('/projects/7')

    const toggle = await screen.findByRole('group', { name: 'Unit system' })
    expect(
      within(toggle).getByRole('button', { name: 'Metric' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      within(toggle).getByRole('button', { name: 'Imperial' }),
    ).toHaveAttribute('aria-pressed', 'false')
  })

  it('saves a new unit system straight away and reloads the list, with total lengths in it', async () => {
    const user = userEvent.setup()
    let updated: unknown
    const segments = [...savedSegments]
    mockApi({
      segments,
      onUpdateProject: (body) => {
        updated = body
        segments.splice(0, 2, ...segmentsInFeet)
        return Promise.resolve(jsonResponse({ ...project, ...body }))
      },
    })
    renderAt('/projects/7')
    const toggle = await screen.findByRole('group', { name: 'Unit system' })
    await screen.findByRole('list', { name: 'Segments' })

    await user.click(within(toggle).getByRole('button', { name: 'Imperial' }))

    expect(
      await within(toggle).findByRole('button', {
        name: 'Imperial',
        pressed: true,
      }),
    ).toBeInTheDocument()
    expect(updated).toEqual({ name: 'Crystal Cave', unitSystem: 'imperial' })
    const list = screen.getByRole('list', { name: 'Segments' })
    const items = await within(list).findAllByText(/stations · .* ft$/)
    expect(items.map((item) => item.textContent)).toEqual([
      '2026-11-21 · 4 stations · 50.9 ft',
      '2026-03-02 · 2 stations · 98.4 ft',
    ])
    expect(trackEvent).toHaveBeenCalledWith('ProjectUnitSystemChanged', {
      unitSystem: 'imperial',
    })
  })

  it('keeps the rename field as typed when the unit system changes', async () => {
    const user = userEvent.setup()
    mockApi()
    renderAt('/projects/7')
    const toggle = await screen.findByRole('group', { name: 'Unit system' })
    await fill(user, screen.getByLabelText(/Project name/), 'Not saved yet')

    await user.click(within(toggle).getByRole('button', { name: 'Imperial' }))

    await within(toggle).findByRole('button', {
      name: 'Imperial',
      pressed: true,
    })
    expect(screen.getByLabelText(/Project name/)).toHaveValue('Not saved yet')
    expect(
      screen.getByRole('heading', { name: 'Crystal Cave' }),
    ).toBeInTheDocument()
  })

  it('says when the unit system could not be saved, and keeps the one the project has', async () => {
    const user = userEvent.setup()
    mockApi({
      onUpdateProject: () =>
        Promise.resolve(new Response(null, { status: 500 })),
    })
    renderAt('/projects/7')
    const toggle = await screen.findByRole('group', { name: 'Unit system' })

    await user.click(within(toggle).getByRole('button', { name: 'Imperial' }))

    expect(
      await screen.findByText('Unable to change the unit system.'),
    ).toBeInTheDocument()
    expect(
      within(toggle).getByRole('button', { name: 'Metric' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(trackException).toHaveBeenCalledTimes(1)
  })

  it("shows the can't reach message when the API is unreachable on changing it", async () => {
    const user = userEvent.setup()
    mockApi({ onUpdateProject: unreachable })
    renderAt('/projects/7')
    const toggle = await screen.findByRole('group', { name: 'Unit system' })

    await user.click(within(toggle).getByRole('button', { name: 'Imperial' }))

    expect(await screen.findByText(unreachableMessage)).toBeInTheDocument()
  })

  it('does nothing when the current unit system is chosen again', async () => {
    const user = userEvent.setup()
    mockApi()
    renderAt('/projects/7')
    const toggle = await screen.findByRole('group', { name: 'Unit system' })

    await user.click(within(toggle).getByRole('button', { name: 'Metric' }))

    expect(
      within(toggle).getByRole('button', { name: 'Metric' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(fetch).not.toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/projects\/7$/),
      expect.objectContaining({ method: 'PUT' }),
    )
  })
})
