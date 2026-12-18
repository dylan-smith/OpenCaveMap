import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { fill } from '../../test/fill'
import {
  mockApi,
  openSavedSegment,
  rejected,
  savedSegment,
  segmentWithArrow,
  wideScreen,
  wouldPrompt,
} from '../fixtures'
import { alongShot, arrows, mapDrawing } from '../map/fixtures'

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

describe('arrows on the segment entry screen', () => {
  it('adds an arrow where a shot was clicked in map mode, draws it there, and saves it with the segment', async () => {
    const user = userEvent.setup()
    wideScreen()
    let replaced: unknown
    mockApi({
      onReplace: (body) => {
        replaced = body
        return Promise.resolve(new Response(JSON.stringify(savedSegment())))
      },
    })
    await openSavedSegment()
    expect(arrows()).toHaveLength(0)
    const clicked = alongShot(0, 0.25)

    await user.pointer({
      keys: '[MouseLeft]',
      target: mapDrawing(3),
      coords: clicked,
    })
    await user.click(
      within(screen.getByRole('menu', { name: 'Shot 3.1' })).getByRole(
        'menuitem',
        { name: 'Add arrow here' },
      ),
    )

    expect(screen.queryByRole('menu')).toBeNull()
    // Its panel opens at once.
    expect(
      screen.getByRole('dialog', { name: 'Arrow on Shot 3.1' }),
    ).toBeVisible()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    const [arrow] = arrows()
    expect(arrows()).toHaveLength(1)
    expect(arrow).toHaveAttribute('data-color', 'red')
    const [, x, y] = /translate\(([\d.-]+) ([\d.-]+)\)/.exec(
      arrow.getAttribute('transform') ?? '',
    ) ?? [null, 'NaN', 'NaN']
    expect(Number(x)).toBeCloseTo(clicked.clientX)
    expect(Number(y)).toBeCloseTo(clicked.clientY)
    expect(wouldPrompt()).toBe(true)

    await user.click(screen.getByRole('button', { name: 'Save segment' }))

    expect(replaced).toMatchObject({
      shots: [
        {
          id: 201,
          lineMarkers: [
            {
              id: null,
              position: expect.closeTo(0.25) as number,
              type: 'arrow',
              direction: 'towardsFrom',
              color: 'red',
              note: '',
            },
          ],
        },
        { id: 202, lineMarkers: [] },
      ],
    })
  })

  it('draws arrows on the small segment map in edit mode, keeps one on a shot that can’t be drawn, and saves it', async () => {
    const user = userEvent.setup()
    let replaced: unknown
    mockApi({
      saved: segmentWithArrow(),
      onReplace: (body) => {
        replaced = body
        return Promise.resolve(new Response(JSON.stringify(savedSegment())))
      },
    })
    await openSavedSegment()
    expect(arrows()).toHaveLength(1)
    expect(arrows()[0]).toHaveAttribute('data-color', 'white')

    await fill(user, screen.getByLabelText('Shot 3.2 distance (m)'), '')

    expect(arrows()).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Save segment' }))
    expect(replaced).toMatchObject({
      shots: [
        { id: 201, lineMarkers: [] },
        {
          id: 202,
          distance: null,
          lineMarkers: [
            {
              id: 301,
              position: 0.5,
              direction: 'towardsTo',
              color: 'white',
              note: 'Exit',
            },
          ],
        },
      ],
    })
  })

  it('names the arrow a rejected save’s message about it belongs to', async () => {
    const user = userEvent.setup()
    mockApi({
      saved: segmentWithArrow(),
      onReplace: () =>
        rejected({
          'shots[1].lineMarkers[0].note': [
            'Note must be 500 characters or fewer.',
          ],
        }),
    })
    await openSavedSegment()

    await user.click(screen.getByRole('button', { name: 'Save segment' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Arrow on Shot 3.2: Note must be 500 characters or fewer.',
    )
  })
})
