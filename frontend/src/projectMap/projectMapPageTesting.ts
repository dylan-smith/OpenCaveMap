import { act, screen, waitFor } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, vi } from 'vitest'
import { setSession } from '../auth/session'
import { stationAt } from '../segments/map/fixtures'
import { mockFetch } from '../test/mockFetch'
import { renderAt } from '../test/renderAt'

// What the project map page's route tests share: telemetry mocked, a session signed in for each test, and opening the
// page and acting on it. A test file imports it before any other of the app's modules, so that telemetry is mocked
// before anything loads it: vi.mock is hoisted only within this module.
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
