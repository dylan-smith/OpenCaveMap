import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../auth/session'
import { trackEvent, trackException } from '../telemetry'
import {
  jsonResponse,
  mockFetch,
  pageRequests,
  unreachable,
  unreachableMessage,
} from '../test/mockFetch'
import { renderAt } from '../test/renderAt'
import ProjectDetailPage from './ProjectDetailPage'
import { fill } from '../test/fill'

vi.mock('../telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

// Signed in, since the app only shows the sign-in page otherwise. auth.test.tsx covers signing in and out.
beforeEach(() => {
  setSession({ token: 'test:Tester', name: 'Tester', provider: 'test' })
})

afterEach(() => {
  // Signing out re-renders the app if a test left it mounted.
  act(() => setSession(null))
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

// The page on its own, in place of the route's, which other features add their sections to. Their tests cover those.
function renderProjectPage(path = '/projects/7') {
  return renderAt(path, [
    { path: 'projects/:id', element: <ProjectDetailPage /> },
  ])
}

describe('project page', () => {
  it('shows the project with its name ready to edit', async () => {
    mockFetch(async () => jsonResponse({ id: 7, name: 'Crystal Cave' }))

    renderProjectPage()

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Crystal Cave' }),
      ).toBeInTheDocument()
    })
    expect(screen.getByLabelText(/Project name/)).toHaveValue('Crystal Cave')
    expect(
      screen.getByRole('link', { name: '← Back to projects' }),
    ).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Map' })).toHaveAttribute(
      'href',
      '/projects/7/map',
    )
  })

  it("shows the not found page when the project doesn't exist", async () => {
    mockFetch(async () => new Response(null, { status: 404 }))

    renderProjectPage()

    await waitFor(() => {
      expect(
        screen.getByText(
          "That project doesn't exist. It may have been deleted.",
        ),
      ).toBeInTheDocument()
    })
  })

  // What counts as an id is in parseId.test.ts.
  it('shows the not found page for an id that is not one, without calling the API', () => {
    mockFetch(async () => jsonResponse({}))

    renderProjectPage('/projects/cave')

    expect(
      screen.getByRole('heading', { name: 'Page not found' }),
    ).toBeInTheDocument()
    expect(pageRequests()).toHaveLength(0)
  })

  it('shows error message when the API is unreachable', async () => {
    mockFetch(unreachable)

    renderProjectPage()

    await waitFor(() => {
      expect(screen.getByText(unreachableMessage)).toBeInTheDocument()
    })
  })

  it('renames the project', async () => {
    const user = userEvent.setup()
    const fetchMock = mockFetch(async (_url, init) =>
      init?.method === 'PUT'
        ? jsonResponse({ id: 7, name: 'Crystal Cave 2026' })
        : jsonResponse({ id: 7, name: 'Crystal Cave' }),
    )

    renderProjectPage()
    const input = await screen.findByLabelText(/Project name/)

    await fill(user, input, ' Crystal Cave 2026 ')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Crystal Cave 2026' }),
      ).toBeInTheDocument()
    })
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')
    expect(put?.[0]).toMatch(/\/api\/projects\/7$/)
    expect(put?.[1]?.body).toBe(JSON.stringify({ name: 'Crystal Cave 2026' }))
    expect(trackEvent).toHaveBeenCalledWith('ProjectUpdated')
  })

  it("shows the API's message when renaming to a name already in use", async () => {
    const user = userEvent.setup()
    mockFetch(async (_url, init) =>
      init?.method === 'PUT'
        ? jsonResponse(
            { message: 'A project with this name already exists.' },
            409,
          )
        : jsonResponse({ id: 7, name: 'Crystal Cave' }),
    )

    renderProjectPage()
    const input = await screen.findByLabelText(/Project name/)

    await fill(user, input, 'Sump survey')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => {
      expect(
        screen.getByText('A project with this name already exists.'),
      ).toBeInTheDocument()
    })
    expect(
      screen.getByRole('heading', { name: 'Crystal Cave' }),
    ).toBeInTheDocument()
    expect(trackException).not.toHaveBeenCalled()
  })

  it('deletes the project and goes back to the list', async () => {
    const user = userEvent.setup()
    let deleted = false
    const fetchMock = mockFetch(async (url, init) => {
      if (init?.method === 'DELETE') {
        deleted = true
        return new Response(null, { status: 204 })
      }
      return /\/api\/projects$/.test(url)
        ? jsonResponse(deleted ? [] : [{ id: 7, name: 'Crystal Cave' }])
        : jsonResponse({ id: 7, name: 'Crystal Cave' })
    })

    renderProjectPage()
    await user.click(await screen.findByRole('button', { name: 'Delete' }))

    await waitFor(() => {
      expect(screen.getByText('No projects yet.')).toBeInTheDocument()
    })
    const deleteCall = fetchMock.mock.calls.find(
      ([, init]) => init?.method === 'DELETE',
    )
    expect(deleteCall?.[0]).toMatch(/\/api\/projects\/7$/)
    expect(trackEvent).toHaveBeenCalledWith('ProjectDeleted')
  })

  it('shows error message when deleting fails', async () => {
    const user = userEvent.setup()
    mockFetch(async (_url, init) =>
      init?.method === 'DELETE'
        ? new Response(null, { status: 500 })
        : jsonResponse({ id: 7, name: 'Crystal Cave' }),
    )

    renderProjectPage()
    await user.click(await screen.findByRole('button', { name: 'Delete' }))

    await waitFor(() => {
      expect(screen.getByText('Unable to delete project.')).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled()
  })
})
