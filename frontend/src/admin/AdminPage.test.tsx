import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../auth/session'
import { waitForLoaded } from '../test/waitForLoaded'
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
          projects: 61,
          segments: 1234,
          projectsAddedLast30Days: 7,
          segmentsAddedLast30Days: 88,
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
      'Projects61',
      `Segments${(1234).toLocaleString()}`,
      'Projects added in the last 30 days7',
      'Segments added in the last 30 days88',
    ])
    expect(shownInColumn('User')).toEqual([
      ['Ann', 'ann@example.com'],
      ['admin'],
    ])
    // The screen may cut it short.
    expect(screen.getByText('ann@example.com')).toHaveAttribute(
      'title',
      'ann@example.com',
    )
    expect(
      screen.getByRole('columnheader', { name: 'Active days 7d 30d All' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: '2 6 48' })).toBeInTheDocument()
    expect(shownInColumn('Joined')).toEqual([
      [expect.stringContaining('2026')],
      [expect.stringContaining('2026')],
    ])
  })

  it('shows what each user has made', async () => {
    mockAdminPage(
      adminData({
        users: [
          adminUser({
            projects: 3,
            segments: 15,
            importedSegments: 11,
            typedSegments: 4,
            stations: 120,
            connections: 9,
            lineMarkers: 27,
            unsurveyedLines: 6,
            unitSystems: ['imperial', 'metric'],
            hasSampleProject: false,
          }),
          adminUser(),
        ],
      }),
    )

    renderAt('/admin')
    await screen.findByRole('table')

    expect(shownInColumn('Projects')).toEqual([
      ['3', 'Sample deleted'],
      ['0', 'Sample kept'],
    ])
    expect(shownInColumn('Segments')).toEqual([
      ['15', '11 imported · 4 typed'],
      ['0', '0 imported · 0 typed'],
    ])
    expect(shownInColumn('Stations')).toEqual([
      ['120', '9 connections'],
      ['0', '0 connections'],
    ])
    expect(shownInColumn('Line markers')).toEqual([
      ['27', '6 unsurveyed'],
      ['0', '0 unsurveyed'],
    ])
    expect(shownInColumn('Units')).toEqual([['Metric, Imperial'], ['None']])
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
    expect(shownInColumn('User')).toEqual([['Cal'], ['Bea'], ['Ann']])
    expect(shownInColumn('Last active')).toEqual([
      [expect.stringContaining('2026'), expect.stringContaining(':00')],
      [expect.stringContaining('2026'), expect.stringContaining(':00')],
      ['Not recorded'],
    ])

    await user.click(screen.getByRole('button', { name: 'User' }))

    expect(
      screen.getByRole('columnheader', { name: 'User Email' }),
    ).toHaveAttribute('aria-sort', 'ascending')
    expect(shownInColumn('User')).toEqual([['Ann'], ['Bea'], ['Cal']])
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
