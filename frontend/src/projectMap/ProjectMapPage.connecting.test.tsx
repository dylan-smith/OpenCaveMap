import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../auth/session'
import { stationAt } from '../segments/map/fixtures'
import {
  jsonResponse,
  unreachable,
  unreachableMessage,
} from '../test/mockFetch'
import { connectedProjectMap, drawing, openProjectMap } from './fixtures'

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

// The stations are drawn in segment order: 1.0, 1.1, 1.2, 2.0, 2.1, 3.0 and 3.1, where 1.1 and 2.0 are one point.
const station12 = 2
const station21 = 4
const station30 = 5

// Opens project 7's project map, before segment 3 is connected, with the API answering a request to connect with
// connect, and a second load of the project map with the map once it is connected.
async function openConnectedMap(
  connect: () => Promise<Response> = async () =>
    jsonResponse({ id: 502, stationId: 103, otherStationId: 121 }, 201),
) {
  const { apart, joined } = connectedProjectMap()
  let loads = 0
  return openProjectMap(async (_url, init) => {
    if (init?.method === 'POST') {
      return connect()
    }
    loads += 1
    return jsonResponse(loads === 1 ? apart : joined)
  })
}

async function pressStation(
  user: ReturnType<typeof userEvent.setup>,
  index: number,
) {
  await user.pointer({
    keys: '[MouseLeft]',
    target: drawing(),
    coords: stationAt(index),
  })
}

// Chooses "Connect to…" in the menu of the station at index.
async function startConnecting(
  user: ReturnType<typeof userEvent.setup>,
  index: number,
) {
  await pressStation(user, index)
  await user.click(screen.getByRole('menuitem', { name: 'Connect to…' }))
}

function connectRequests(
  fetch: Awaited<ReturnType<typeof openProjectMap>>['fetch'],
) {
  return fetch.mock.calls.filter(([, init]) => init?.method === 'POST')
}

function dimmedSegments() {
  return within(drawing()).queryAllByTestId('project-map-dimmed-segment')
}

function pointLabels() {
  return screen
    .queryAllByTestId('project-map-point-label')
    .map((label) => label.textContent)
}

describe('project map page, connecting', () => {
  it('draws a connected point as one station labelled with both, whose menu, reached by keyboard, removes its connection or opens either segment', async () => {
    const user = userEvent.setup()
    await openConnectedMap()

    expect(pointLabels()).toEqual(['1.1 / 2.0'])
    screen.getByRole('button', { name: 'Station 1.1 / 2.0' }).focus()
    await user.keyboard('{Enter}')

    const menu = screen.getByRole('menu', { name: 'Station 1.1 / 2.0' })
    const items = within(menu).getAllByRole('menuitem')
    expect(items.map((item) => item.textContent)).toEqual([
      'Connect to…',
      'Remove connection to 2.0',
      'Open segment 1',
      'Open segment 2',
    ])
    expect(items[2]).toHaveAttribute('href', '/projects/7/segments/10')
    expect(items[3]).toHaveAttribute('href', '/projects/7/segments/11')
  })

  it('asks for the other station, dimming the first station’s group, whose stations do nothing when pressed', async () => {
    const user = userEvent.setup()
    const { fetch } = await openConnectedMap()

    await startConnecting(user, station12)

    expect(screen.queryByRole('menu')).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Press the station that 1.2 connects to.',
    )
    const dimmed = dimmedSegments()
    expect(dimmed).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Station 2.1' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await pressStation(user, station21)
    expect(screen.queryByRole('menu')).toBeNull()
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(connectRequests(fetch)).toHaveLength(0)
  })

  it.each([
    {
      way: 'Cancel',
      end: (user: ReturnType<typeof userEvent.setup>) =>
        user.click(screen.getByRole('button', { name: 'Cancel' })),
    },
    {
      way: 'Escape',
      end: (user: ReturnType<typeof userEvent.setup>) =>
        user.keyboard('{Escape}'),
    },
  ])('backs out with $way, sending nothing', async ({ end }) => {
    const user = userEvent.setup()
    const { fetch } = await openConnectedMap()
    await startConnecting(user, station12)

    await end(user)

    expect(screen.queryByRole('status')).toBeNull()
    expect(dimmedSegments()).toHaveLength(0)
    await pressStation(user, station30)
    expect(
      screen.getByRole('menu', { name: 'Station 3.0' }),
    ).toBeInTheDocument()
    expect(connectRequests(fetch)).toHaveLength(0)
  })

  it('connects the station pressed next, moving its segment to meet the first, which stays where it is', async () => {
    const user = userEvent.setup()
    const { fetch } = await openConnectedMap()
    const first = stationAt(station12)
    await startConnecting(user, station12)

    await pressStation(user, station30)

    await waitFor(() => {
      expect(pointLabels()).toEqual(['1.1 / 2.0', '1.2 / 3.0'])
    })
    const [[url, init]] = connectRequests(fetch)
    expect(url).toMatch(/\/api\/projects\/7\/connections$/)
    expect(JSON.parse(init?.body as string)).toEqual({
      stationId: 103,
      otherStationId: 121,
    })
    expect(screen.queryByRole('status')).toBeNull()
    for (const index of [station12, station30]) {
      expect(stationAt(index).clientX).toBeCloseTo(first.clientX)
      expect(stationAt(index).clientY).toBeCloseTo(first.clientY)
    }
  })

  it.each([
    {
      case: 'the API refuses it',
      response: async () =>
        jsonResponse(
          {
            errors: { otherStationId: ['These stations are already joined.'] },
          },
          400,
        ),
      message: 'These stations are already joined.',
    },
    {
      case: 'the API fails',
      response: async () => new Response(null, { status: 500 }),
      message: 'Unable to connect the stations.',
    },
    {
      case: "the API can't be reached",
      response: unreachable,
      message: unreachableMessage,
    },
  ])(
    'says what went wrong when $case, and ends connecting',
    async ({ response, message }) => {
      const user = userEvent.setup()
      await openConnectedMap(response)
      await startConnecting(user, station12)

      await pressStation(user, station30)

      expect(await screen.findByText(message)).toBeInTheDocument()
      expect(screen.queryByRole('status')).toBeNull()
      expect(pointLabels()).toEqual(['1.1 / 2.0'])
    },
  )
})
