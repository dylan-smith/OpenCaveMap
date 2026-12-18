import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { fill } from '../../test/fill'
import {
  mockApi,
  openSavedSegment,
  savedSegment,
  wideScreen,
} from '../fixtures'
import { alongShot, arrows, cookies, mapDrawing, rems } from '../map/fixtures'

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

// Saved segment 3 in map mode, with shot 3.1's menu open where it was clicked, a quarter along it, which this returns.
// Each saved segment sent is kept in sent.
async function openShotMenu(
  user: ReturnType<typeof userEvent.setup>,
  sent: unknown[] = [],
) {
  wideScreen()
  mockApi({
    onReplace: (body) => {
      sent.push(body)
      return Promise.resolve(new Response(JSON.stringify(savedSegment())))
    },
  })
  await openSavedSegment()
  const clicked = alongShot(0, 0.25)
  await user.pointer({
    keys: '[MouseLeft]',
    target: mapDrawing(3),
    coords: clicked,
  })
  return clicked
}

const shotMenu = () => screen.getByRole('menu', { name: 'Shot 3.1' })
const panel = () => screen.getByRole('dialog', { name: 'Cookie on Shot 3.1' })

describe('cookies on the segment entry screen', () => {
  it('adds a cookie from the shot’s menu, after its arrow item, draws it as a circle where the shot was clicked, and saves it with its type', async () => {
    const user = userEvent.setup()
    const sent: unknown[] = []
    const clicked = await openShotMenu(user, sent)

    expect(
      within(shotMenu())
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual([
      'Mark as jump shot',
      'Add arrow here',
      'Add cookie here',
      'Add REM here',
    ])
    await user.click(
      within(shotMenu()).getByRole('menuitem', { name: 'Add cookie here' }),
    )

    // Its panel opens at once.
    expect(panel()).toBeVisible()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(arrows()).toHaveLength(0)
    const [cookie] = cookies()
    expect(cookie.tagName).toBe('circle')
    expect(cookie).toHaveAttribute('data-color', 'red')
    const [, x, y] = /translate\(([\d.-]+) ([\d.-]+)\)/.exec(
      cookie.getAttribute('transform') ?? '',
    ) ?? [null, 'NaN', 'NaN']
    expect(Number(x)).toBeCloseTo(clicked.clientX)
    expect(Number(y)).toBeCloseTo(clicked.clientY)
    await user.click(screen.getByRole('button', { name: 'Save segment' }))

    expect(sent).toMatchObject([
      {
        shots: [
          {
            id: 201,
            lineMarkers: [
              {
                id: null,
                position: expect.closeTo(0.25) as number,
                type: 'cookie',
                direction: null,
                color: 'red',
                note: '',
              },
            ],
          },
          { id: 202, lineMarkers: [] },
        ],
      },
    ])
  })

  it('offers no direction in a cookie’s panel, and changes the cookie as its color and note change, as its tooltip shows', async () => {
    const user = userEvent.setup()
    const clicked = await openShotMenu(user)
    await user.click(
      within(shotMenu()).getByRole('menuitem', { name: 'Add cookie here' }),
    )

    expect(within(panel()).queryByText('Direction')).toBeNull()
    expect(within(panel()).queryAllByRole('radio')).toHaveLength(0)
    await user.click(within(panel()).getByRole('combobox', { name: 'Color' }))
    await user.click(screen.getByRole('option', { name: 'Yellow' }))
    await fill(user, within(panel()).getByLabelText('Note'), 'Exit')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    expect(cookies()[0]).toHaveAttribute('data-color', 'yellow')
    await user.pointer({ target: mapDrawing(3), coords: clicked })
    expect(screen.getByText('Yellow cookie · Shot 3.1 · Exit')).toBeVisible()
  })
})

describe('REMs on the segment entry screen', () => {
  it('adds a REM from the shot’s menu, draws it as a rectangle with its long side along the shot where it was clicked, and saves it with its type', async () => {
    const user = userEvent.setup()
    const sent: unknown[] = []
    const clicked = await openShotMenu(user, sent)
    await user.click(
      within(shotMenu()).getByRole('menuitem', { name: 'Add REM here' }),
    )

    // Its panel opens at once.
    expect(
      screen.getByRole('dialog', { name: 'REM on Shot 3.1' }),
    ).toBeVisible()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(cookies()).toHaveLength(0)
    const [rem] = rems()
    expect(rem.tagName).toBe('rect')
    expect(rem).toHaveAttribute('data-color', 'red')
    expect(Number(rem.getAttribute('width'))).toBeGreaterThan(
      Number(rem.getAttribute('height')),
    )
    const [, x, y, rotation] =
      /translate\(([\d.-]+) ([\d.-]+)\) rotate\(([\d.-]+)\)/.exec(
        rem.getAttribute('transform') ?? '',
      ) ?? [null, 'NaN', 'NaN', 'NaN']
    expect(Number(x)).toBeCloseTo(clicked.clientX)
    expect(Number(y)).toBeCloseTo(clicked.clientY)
    const [from, to] = [alongShot(0, 0), alongShot(0, 1)]
    const along =
      (Math.atan2(to.clientY - from.clientY, to.clientX - from.clientX) * 180) /
      Math.PI
    expect(Number(rotation)).toBeCloseTo((along + 360) % 360)
    await user.click(screen.getByRole('button', { name: 'Save segment' }))

    expect(sent).toMatchObject([
      {
        shots: [
          {
            id: 201,
            lineMarkers: [
              {
                id: null,
                position: expect.closeTo(0.25) as number,
                type: 'rem',
                direction: null,
                color: 'red',
                note: '',
              },
            ],
          },
          { id: 202, lineMarkers: [] },
        ],
      },
    ])
  })
})
