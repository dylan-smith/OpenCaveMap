import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../auth/session'
import { wideScreen } from '../segments/fixtures'
import {
  arrows,
  openWaterDiscs,
  spacing,
  stationAt,
  stations,
  unsurveyedLines,
  zoomInButton,
} from '../segments/map/fixtures'
import {
  jsonResponse,
  mockFetch,
  unreachable,
  unreachableMessage,
} from '../test/mockFetch'
import { renderAt } from '../test/renderAt'
import { projectMap } from './fixtures'

vi.mock('../telemetry', () => ({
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

// Opens project 7's project map with the API answering its request with response.
async function openProjectMap(response: () => Promise<Response>) {
  const fetch = mockFetch(response)
  const view = renderAt('/projects/7/map')
  await waitFor(() => {
    expect(screen.queryByRole('progressbar')).toBeNull()
  })
  return { ...view, fetch }
}

// The drawing, shown at its own size at the page's corner, as the test environment lays nothing out.
function drawing() {
  const element = screen.getByRole('img', { name: 'Project map' })
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(
    DOMRect.fromRect({ x: 0, y: 0, width: 400, height: 300 }),
  )
  return element
}

describe('project map page', () => {
  it('draws every segment apart from the others, each with its marks, under a heading and a link back to the project', async () => {
    const { fetch } = await openProjectMap(async () =>
      jsonResponse(projectMap()),
    )

    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/projects\/7\/map$/),
      expect.anything(),
    )
    expect(
      screen.getByRole('heading', { name: 'Project map' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: '← Back to project' }),
    ).toHaveAttribute('href', '/projects/7')
    const map = within(drawing())
    expect(map.getAllByTestId('segment-map-station')).toHaveLength(5)
    expect(map.getAllByTestId('segment-map-shot')).toHaveLength(3)
    // Segment 1's jump shot is dashed and its permanent shot isn't, and segment 3 ends at an end of line.
    const dashed = map
      .getAllByTestId('segment-map-shot')
      .map((shot) => shot.hasAttribute('stroke-dasharray'))
    expect(dashed).toEqual([false, true, false])
    expect(map.getAllByTestId('segment-map-station')[4]).toHaveAttribute(
      'data-end-of-line',
    )
    expect(openWaterDiscs()).toHaveLength(1)
    expect(
      map
        .getAllByTestId('segment-map-station-label')
        .map((label) => label.textContent),
    ).toEqual(['T'])
    expect(arrows()).toHaveLength(1)
    expect(unsurveyedLines()).toHaveLength(1)
    // Segment 3 is east of all of segment 1, north up: its line heads south.
    const [a, b, c, d, e] = stations()
    expect(Math.min(d.clientX, e.clientX)).toBeGreaterThan(
      Math.max(a.clientX, b.clientX, c.clientX),
    )
    expect(e.clientY).toBeGreaterThan(d.clientY)
    expect(c.clientY).toBeLessThan(b.clientY)
  })

  it('draws the one segment of a project with only one', async () => {
    const [onlyGroup] = projectMap().groups
    await openProjectMap(async () => jsonResponse({ groups: [onlyGroup] }))

    const map = within(drawing())
    expect(map.getAllByTestId('segment-map-station')).toHaveLength(3)
    expect(map.getAllByTestId('segment-map-shot')).toHaveLength(2)
  })

  it('says there is nothing to draw yet for a project with no segments', async () => {
    await openProjectMap(async () => jsonResponse({ groups: [] }))

    expect(
      screen.getByText(/There's nothing to draw yet\./),
    ).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Project map' })).toBeNull()
  })

  it('zooms in with its button, spreading the stations 1.5 times', async () => {
    const user = userEvent.setup()
    // A system that asks for reduced motion, so the zoom lands at once.
    wideScreen()
    await openProjectMap(async () => jsonResponse(projectMap()))
    const fitted = spacing()

    await user.click(zoomInButton())

    expect(spacing()).toBeCloseTo(fitted * 1.5)
  })

  it('opens a menu on a station clicked, whose "Open segment" goes to that segment', async () => {
    const user = userEvent.setup()
    await openProjectMap(async () => jsonResponse(projectMap()))

    await user.pointer({
      keys: '[MouseLeft]',
      target: drawing(),
      coords: stationAt(4),
    })

    const menu = screen.getByRole('menu', { name: 'Station 3.1' })
    const items = within(menu).getAllByRole('menuitem')
    expect(items.map((item) => item.textContent)).toEqual(['Open segment'])
    expect(items[0]).toHaveAttribute('href', '/projects/7/segments/12')
  })

  it.each([
    {
      case: 'the API fails',
      response: async () => new Response(null, { status: 500 }),
      message: 'Unable to load the project map.',
    },
    {
      case: "the API can't be reached",
      response: unreachable,
      message: unreachableMessage,
    },
    {
      case: "the project isn't the user's",
      response: async () => new Response(null, { status: 404 }),
      message: "That project doesn't exist. It may have been deleted.",
    },
  ])('says what went wrong when $case', async ({ response, message }) => {
    await openProjectMap(response)

    expect(screen.getByText(message)).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Project map' })).toBeNull()
  })
})
