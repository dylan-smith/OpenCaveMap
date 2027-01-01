import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../auth/session'
import { waitForLoaded } from '../projects/fixtures'
import {
  jsonResponse,
  mockFetch,
  pageRequests,
  unreachable,
  unreachableMessage,
} from '../test/mockFetch'
import { renderAt } from '../test/renderAt'
import { adminData, adminUser, mockAdminPage, shownInColumn } from './fixtures'

vi.mock('../telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

beforeEach(() => {
  setSession({ token: 'test:admin', name: 'admin', provider: 'test' })
})

afterEach(() => {
  // Signing out re-renders the app if a test left it mounted.
  act(() => setSession(null))
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('admin page', () => {
  it('opens from the navigation with the totals and a row for each user', async () => {
    const user = userEvent.setup()
    mockAdminPage(
      adminData({
        totals: {
          users: 40,
          usersJoinedLast7Days: 2,
          usersJoinedLast30Days: 9,
          usersActiveLast7Days: 5,
          usersActiveLast30Days: 14,
        },
        users: [
          adminUser({
            name: 'Ann',
            email: 'ann@example.com',
            activeDaysLast7Days: 2,
            activeDaysLast30Days: 6,
            activeDaysTotal: 48,
          }),
          adminUser({ name: 'admin', email: null }),
        ],
      }),
    )

    renderAt('/')
    await user.click(await screen.findByRole('link', { name: 'Admin' }))

    expect(
      await screen.findByRole('heading', { name: 'Admin' }),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('list', { name: 'Totals' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'Users40',
      'Joined in the last 7 days2',
      'Joined in the last 30 days9',
      'Active in the last 7 days5',
      'Active in the last 30 days14',
    ])
    expect(shownInColumn('Name')).toEqual(['Ann', 'admin'])
    expect(shownInColumn('Email')).toEqual(['ann@example.com', ''])
    expect(shownInColumn('Active days (last 7)')).toEqual(['2', '0'])
    expect(shownInColumn('Active days (last 30)')).toEqual(['6', '0'])
    expect(shownInColumn('Active days (total)')).toEqual(['48', '0'])
    expect(shownInColumn('Joined')).toEqual([
      expect.stringContaining('2026'),
      expect.stringContaining('2026'),
    ])
  })

  it('opens with the user active last first and those with no activity recorded last, and sorts by the column clicked', async () => {
    const user = userEvent.setup()
    mockAdminPage(
      adminData({
        users: [
          adminUser({ name: 'Ann' }),
          adminUser({ name: 'Bea', lastActiveAt: '2026-12-02T12:00:00+00:00' }),
          adminUser({ name: 'Cal', lastActiveAt: '2026-12-03T12:00:00+00:00' }),
        ],
      }),
    )

    renderAt('/admin')

    expect(
      await screen.findByRole('columnheader', { name: 'Last active' }),
    ).toHaveAttribute('aria-sort', 'descending')
    expect(shownInColumn('Name')).toEqual(['Cal', 'Bea', 'Ann'])
    expect(shownInColumn('Last active')).toEqual([
      expect.stringContaining('2026'),
      expect.stringContaining('2026'),
      'Not recorded',
    ])

    await user.click(screen.getByRole('button', { name: 'Name' }))

    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute(
      'aria-sort',
      'ascending',
    )
    expect(shownInColumn('Name')).toEqual(['Ann', 'Bea', 'Cal'])

    await user.click(screen.getByRole('button', { name: 'Name' }))

    expect(shownInColumn('Name')).toEqual(['Cal', 'Bea', 'Ann'])
  })

  it('is not there for a user who is not an admin, who sees no link to it', async () => {
    mockFetch(async () => jsonResponse([]))

    renderAt('/admin')

    expect(
      await screen.findByRole('heading', { name: 'Page not found' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Admin' }),
    ).not.toBeInTheDocument()
    expect(pageRequests()).toHaveLength(0)
  })

  it.each([
    [
      'fails',
      () => Promise.resolve(new Response(null, { status: 500 })),
      'Unable to load the Admin page.',
    ],
    ["can't be reached", unreachable, unreachableMessage],
  ])('says so when the API %s', async (_, respond, message) => {
    mockFetch(respond, { isAdmin: true })

    renderAt('/admin')

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it("says so when it can't be told who is signed in", async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(null, { status: 500 }),
    )

    renderAt('/admin')
    await waitForLoaded()

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Unable to load the Admin page.',
    )
  })
})
