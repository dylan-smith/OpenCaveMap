import { act, screen, waitFor } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, vi } from 'vitest'
import { setSession } from '../auth/session'
import { stationAt } from '../segments/map/fixtures'
import { jsonResponse, mockFetch } from '../test/mockFetch'
import { renderAt } from '../test/renderAt'
import type { ProjectMap } from './api'

// What the project map page's route tests share: a session signed in for each test, and opening the page and acting on
// it. Each test file mocks telemetry itself, since vi.mock is hoisted only within the file that calls it.

// Signs a user in before each test of the file that calls it, and out after, clearing every mock.
export function signedInForEachTest() {
  beforeEach(() => {
    setSession({ token: 'test:Tester', name: 'Tester', provider: 'test' })
  })

  afterEach(() => {
    act(() => setSession(null))
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })
}

// Opens project 7's project map with the API answering each request with what handler gives it.
export async function openProjectMap(
  handler: (url: string, init?: RequestInit) => Promise<Response>,
) {
  const fetch = mockFetch(handler)
  const view = renderAt('/projects/7/map')
  await waitFor(() => {
    expect(screen.queryByRole('progressbar')).toBeNull()
  })
  return { ...view, fetch }
}

// The drawing, shown at its own size at the page's corner, as the test environment lays nothing out.
export function drawing() {
  const element = screen.getByRole('img', { name: 'Project map' })
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(
    DOMRect.fromRect({ x: 0, y: 0, width: 400, height: 300 }),
  )
  return element
}

// Presses the station drawn at index, counting every segment's stations in turn, with the mouse.
export async function pressStation(user: UserEvent, index: number) {
  await user.pointer({
    keys: '[MouseLeft]',
    target: drawing(),
    coords: stationAt(index),
  })
}

// The requests the page sent to connect two stations.
export function connectRequests(
  fetch: Awaited<ReturnType<typeof openProjectMap>>['fetch'],
) {
  return fetch.mock.calls.filter(([, init]) => init?.method === 'POST')
}

// The labels of the connected spots drawn, in order.
export function spotLabels() {
  return screen
    .queryAllByTestId('project-map-spot-label')
    .map((label) => label.textContent)
}

// Chooses the item named in the menu of the station drawn at index.
export async function choose(user: UserEvent, index: number, item: string) {
  await pressStation(user, index)
  await user.click(screen.getByRole('menuitem', { name: item }))
}

// A response the API holds back until land is called with it.
export function heldResponse() {
  let land: (landed: Response) => void = () => {}
  const response = new Promise<Response>((resolve) => {
    land = resolve
  })
  return {
    response,
    land: (landed: Response) =>
      act(async () => {
        land(landed)
        await response
      }),
  }
}

// What the API answers a change with once it is stored.
export const saved = () => new Response(null, { status: 204 })

// The test environment has no pointer capture, which a touch on the drawing takes.
export function draggable(element: HTMLElement) {
  element.setPointerCapture = vi.fn()
  return element
}

// The segment selector, also while a menu or panel hides the rest of the page.
export const selector = () =>
  screen.getByRole('combobox', { name: 'Segment', hidden: true })

// Opens project 7's project map as stored gives it each time it is read, with the API answering each change with what
// change gives it. sent gives the changes sent, each with its method, its path under the project and its values.
export async function openForChanges(
  stored: () => ProjectMap,
  change: () => Promise<Response>,
) {
  const { fetch } = await openProjectMap((_url, init) =>
    init?.method ? change() : Promise.resolve(jsonResponse(stored())),
  )
  return {
    sent: () =>
      fetch.mock.calls.flatMap(([url, init]) =>
        init?.method
          ? [
              {
                change: `${init.method} ${(url as string).split('/projects/7/')[1]}`,
                values: init.body
                  ? (JSON.parse(init.body as string) as unknown)
                  : undefined,
              },
            ]
          : [],
      ),
  }
}

// Clicks the drawing with the mouse at a point in the form the pointer takes.
export async function clickAt(
  user: UserEvent,
  coords: { clientX: number; clientY: number },
) {
  await user.pointer({ keys: '[MouseLeft]', target: drawing(), coords })
}
