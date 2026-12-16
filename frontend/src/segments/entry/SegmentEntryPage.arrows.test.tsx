import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { fill } from '../../test/fill'
import {
  mockApi,
  openSavedSegment,
  savedSegment,
  wideScreen,
  wouldPrompt,
} from '../fixtures'
import { mapDrawing } from '../map/fixtures'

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

// The arrows the segment map draws. While a menu is open the rest of the screen is hidden from assistive technology,
// so they are found by test id.
const arrows = () => screen.queryAllByTestId('segment-map-arrow')

// The point a fraction along a shot the segment map draws, in the form the pointer takes.
function alongShot(index: number, fraction: number) {
  const shot = screen.getAllByTestId('segment-map-shot')[index]
  const at = (name: string) => Number(shot.getAttribute(name))
  return {
    clientX: at('x1') + fraction * (at('x2') - at('x1')),
    clientY: at('y1') + fraction * (at('y2') - at('y1')),
  }
}

// Saved segment 3, with shot 3.2 holding a white arrow halfway along it, pointing towards station 3.2.
function segmentWithArrow() {
  const segment = savedSegment()
  return {
    ...segment,
    shots: [
      segment.shots[0],
      {
        ...segment.shots[1],
        lineMarkers: [
          {
            id: 301,
            position: 0.5,
            direction: 'towardsTo',
            colour: 'white',
            note: 'Exit',
          },
        ],
      },
    ],
  }
}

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
    const [arrow] = arrows()
    expect(arrows()).toHaveLength(1)
    expect(arrow).toHaveAttribute('data-colour', 'red')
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
              direction: 'towardsFrom',
              colour: 'red',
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
    expect(arrows()[0]).toHaveAttribute('data-colour', 'white')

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
              colour: 'white',
              note: 'Exit',
            },
          ],
        },
      ],
    })
  })
})
