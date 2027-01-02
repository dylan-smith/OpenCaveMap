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
import { waitForLoaded } from '../test/waitForLoaded'
import { renderAt } from '../test/renderAt'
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

describe('projects page', () => {
  it('shows loading state then displays projects as links', async () => {
    mockFetch(async () =>
      jsonResponse([
        { id: 1, name: 'Crystal Cave' },
        { id: 2, name: 'Sump survey' },
      ]),
    )

    renderAt('/')

    expect(screen.getByLabelText('Loading')).toBeInTheDocument()

    await waitFor(() => {
      expect(
        screen.getByRole('link', { name: 'Crystal Cave' }),
      ).toHaveAttribute('href', '/projects/1')
    })
    expect(screen.getByRole('link', { name: 'Sump survey' })).toHaveAttribute(
      'href',
      '/projects/2',
    )
    expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument()
  })

  it('shows "No projects yet." when the list is empty', async () => {
    mockFetch(async () => jsonResponse([]))

    renderAt('/')

    await waitFor(() => {
      expect(screen.getByText('No projects yet.')).toBeInTheDocument()
    })
  })

  it('shows error message when loading fails', async () => {
    mockFetch(async () => new Response(null, { status: 500 }))

    renderAt('/')

    await waitFor(() => {
      expect(screen.getByText('Unable to load projects.')).toBeInTheDocument()
    })
    expect(trackException).toHaveBeenCalledTimes(1)
  })

  it('shows error message when the API is unreachable', async () => {
    mockFetch(unreachable)

    renderAt('/')

    await waitFor(() => {
      expect(screen.getByText(unreachableMessage)).toBeInTheDocument()
    })
  })

  it('creates a project and reloads the list', async () => {
    const user = userEvent.setup()
    const projects = [{ id: 1, name: 'Crystal Cave' }]
    const fetchMock = mockFetch(async (_url, init) => {
      if (init?.method === 'POST') {
        projects.push({ id: 2, name: 'Sump survey' })
        return jsonResponse(projects[1], 201)
      }
      return jsonResponse(projects)
    })

    renderAt('/')
    await waitForLoaded()

    await fill(user, screen.getByLabelText(/Project name/), '  Sump survey  ')
    await user.click(screen.getByRole('button', { name: 'Create project' }))

    await waitFor(() => {
      expect(
        screen.getByRole('link', { name: 'Sump survey' }),
      ).toBeInTheDocument()
    })
    const post = fetchMock.mock.calls.find(
      ([, init]) => init?.method === 'POST',
    )
    expect(post?.[1]?.body).toBe(JSON.stringify({ name: 'Sump survey' }))
    expect(screen.getByLabelText(/Project name/)).toHaveValue('')
    expect(trackEvent).toHaveBeenCalledWith('ProjectCreated')
  })

  it('asks for a name when it is only spaces', async () => {
    const user = userEvent.setup()
    mockFetch(async () => jsonResponse([]))

    renderAt('/')
    await waitForLoaded()

    await fill(user, screen.getByLabelText(/Project name/), '   ')
    await user.click(screen.getByRole('button', { name: 'Create project' }))

    expect(screen.getByText('Project name is required.')).toBeInTheDocument()
    expect(pageRequests()).toHaveLength(1)
  })

  it("shows the API's message for a duplicate name without reporting it", async () => {
    const user = userEvent.setup()
    mockFetch(async (_url, init) =>
      init?.method === 'POST'
        ? jsonResponse(
            { message: 'A project with this name already exists.' },
            409,
          )
        : jsonResponse([{ id: 1, name: 'Crystal Cave' }]),
    )

    renderAt('/')
    await waitForLoaded()

    await fill(user, screen.getByLabelText(/Project name/), 'crystal cave')
    await user.click(screen.getByRole('button', { name: 'Create project' }))

    await waitFor(() => {
      expect(
        screen.getByText('A project with this name already exists.'),
      ).toBeInTheDocument()
    })
    expect(trackException).not.toHaveBeenCalled()
    expect(screen.getByLabelText(/Project name/)).toHaveValue('crystal cave')
  })

  it('shows error message when saving fails', async () => {
    const user = userEvent.setup()
    mockFetch(async (_url, init) =>
      init?.method === 'POST'
        ? new Response(null, { status: 500 })
        : jsonResponse([]),
    )

    renderAt('/')
    await waitForLoaded()

    await fill(user, screen.getByLabelText(/Project name/), 'Crystal Cave')
    await user.click(screen.getByRole('button', { name: 'Create project' }))

    await waitFor(() => {
      expect(screen.getByText('Unable to save project.')).toBeInTheDocument()
    })
    expect(trackException).toHaveBeenCalledTimes(1)
  })
})
