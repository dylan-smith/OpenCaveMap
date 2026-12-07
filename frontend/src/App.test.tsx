import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useBlocker } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from './auth/session'
import { trackPageView } from './telemetry'
import { jsonResponse, mockFetch } from './test/mockFetch'
import { waitForLoaded } from './projects/fixtures'
import { renderAt } from './test/renderAt'

vi.mock('./telemetry', () => ({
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

// The app's shell and moving between its pages. The pages have test files of their own.
describe('App', () => {
  describe('static content', () => {
    it('renders heading and subtitle', async () => {
      mockFetch(async () => jsonResponse([]))

      renderAt('/')

      expect(
        screen.getByRole('heading', { level: 1, name: 'OpenCaveMap' }),
      ).toBeInTheDocument()
      expect(
        screen.getByText('Survey, map and share caves.'),
      ).toBeInTheDocument()
      await waitForLoaded()
    })

    it('links the logo to the projects page', async () => {
      mockFetch(async () => jsonResponse([]))

      renderAt('/')

      expect(screen.getByRole('link', { name: 'OpenCaveMap' })).toHaveAttribute(
        'href',
        '/',
      )
      await waitForLoaded()
    })

    it('tracks a page view', async () => {
      mockFetch(async () => jsonResponse([]))

      renderAt('/')

      expect(trackPageView).toHaveBeenCalledTimes(1)
      await waitForLoaded()
    })

    it('shows the not found page for an unknown address', () => {
      mockFetch(async () => jsonResponse([]))

      renderAt('/nowhere')

      expect(
        screen.getByRole('heading', { name: 'Page not found' }),
      ).toBeInTheDocument()
      expect(fetch).not.toHaveBeenCalled()
    })
  })

  describe('navigation', () => {
    it('lets a page block leaving it', async () => {
      const user = userEvent.setup()
      mockFetch(async () => jsonResponse([]))
      function UnsavedPage() {
        const blocker = useBlocker(true)
        return <p>Blocker {blocker.state}</p>
      }

      renderAt('/unsaved', [{ path: 'unsaved', element: <UnsavedPage /> }])
      await user.click(screen.getByRole('link', { name: 'OpenCaveMap' }))

      expect(screen.getByText('Blocker blocked')).toBeInTheDocument()
      expect(fetch).not.toHaveBeenCalled()
    })

    it('tracks a page view for each navigation', async () => {
      const user = userEvent.setup()
      // The lists of projects and of the project's segments are empty.
      mockFetch(async (url) =>
        /\/(projects|segments)$/.test(url)
          ? jsonResponse([])
          : jsonResponse({ id: 7, name: 'Crystal Cave' }),
      )

      renderAt('/projects/7')
      await user.click(
        await screen.findByRole('link', { name: '← Back to projects' }),
      )
      await waitForLoaded()

      expect(trackPageView).toHaveBeenCalledTimes(2)
    })

    it('shows the error fallback when the app throws', () => {
      // React and the router log caught render errors; keep the test output clean.
      vi.spyOn(console, 'error').mockImplementation(() => {})
      mockFetch(async () => jsonResponse([]))
      vi.mocked(trackPageView).mockImplementationOnce(() => {
        throw new Error('boom')
      })

      renderAt('/')

      expect(screen.getByRole('alert')).toHaveTextContent(
        'Something went wrong. Reload the page to try again.',
      )
    })
  })
})
