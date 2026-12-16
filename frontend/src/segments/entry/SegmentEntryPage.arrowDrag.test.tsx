import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import {
  mockApi,
  openSavedSegment,
  savedSegment,
  segmentWithArrow,
  wideScreen,
  wouldPrompt,
} from '../fixtures'
import {
  alongShot,
  arrowAt,
  draggableDrawing,
  moved,
  pointerOn,
  shifted,
  shotMiddle,
  spacing,
  stations,
  zoomInButton,
} from '../map/fixtures'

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

// Saved segment 3 in map mode, with a white arrow halfway along shot 3.2, zoomed in as many times as given. Each saved
// segment sent is kept in sent. Returns the segment map's drawing, able to capture the pointer.
async function openWithArrow({
  sent = [] as unknown[],
  zoomed = 0,
  user = userEvent.setup(),
} = {}) {
  wideScreen()
  mockApi({
    saved: segmentWithArrow(),
    onReplace: (body) => {
      sent.push(body)
      return Promise.resolve(new Response(JSON.stringify(savedSegment())))
    },
  })
  await openSavedSegment()
  for (let press = 0; press < zoomed; press += 1) {
    await user.click(zoomInButton())
  }
  return draggableDrawing(3)
}

// Where the arrow is drawn, to the nearest unit.
function arrowPlace() {
  const { clientX, clientY } = arrowAt()
  return { clientX: Math.round(clientX), clientY: Math.round(clientY) }
}

function rounded({ clientX, clientY }: { clientX: number; clientY: number }) {
  return { clientX: Math.round(clientX), clientY: Math.round(clientY) }
}

const tooltip = 'White arrow · Shot 3.2 · Points towards Station 3.2 · Exit'

describe('dragging an arrow on the segment map in map mode', () => {
  it('moves it along its shot and onto another with the mouse, at the fitted view, hiding its tooltip and opening nothing, and saves it on the other shot with its id', async () => {
    const user = userEvent.setup()
    const sent: unknown[] = []
    const drawing = await openWithArrow({ sent, user })
    const fitted = stations()
    await user.pointer({ target: drawing, coords: shotMiddle(1) })
    expect(screen.getByText(tooltip)).toBeVisible()

    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: shotMiddle(1) },
      { coords: alongShot(1, 0.4) },
      { coords: alongShot(1, 0.3) },
    ])
    expect(screen.queryByText(tooltip)).toBeNull()
    await user.pointer({ keys: '[/MouseLeft]' })

    expect(arrowPlace()).toEqual(rounded(alongShot(1, 0.3)))
    expect(stations()).toEqual(fitted)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(wouldPrompt()).toBe(true)

    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: arrowAt() },
      { coords: alongShot(0, 0.6) },
      { coords: alongShot(0, 0.5) },
      { keys: '[/MouseLeft]' },
    ])
    expect(arrowPlace()).toEqual(rounded(alongShot(0, 0.5)))
    await user.click(screen.getByRole('button', { name: 'Save segment' }))

    expect(sent).toMatchObject([
      {
        shots: [
          {
            id: 201,
            lineMarkers: [
              {
                id: 301,
                position: expect.closeTo(0.5) as number,
                direction: 'towardsTo',
                colour: 'white',
                note: 'Exit',
              },
            ],
          },
          { id: 202, lineMarkers: [] },
        ],
      },
    ])
  })

  it('opens its panel after a press on it that moves less than the drag threshold, leaving it where it was', async () => {
    const user = userEvent.setup()
    const drawing = await openWithArrow({ user })
    const before = arrowPlace()

    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: shotMiddle(1) },
      { coords: moved(shotMiddle(1), 3, 0) },
      { keys: '[/MouseLeft]' },
    ])

    expect(
      screen.getByRole('dialog', { name: 'Arrow on Shot 3.2' }),
    ).toBeInTheDocument()
    expect(arrowPlace()).toEqual(before)
  })

  it('moves it with one finger that lands beside it, within its touch area, without panning the zoomed segment map', async () => {
    const drawing = await openWithArrow({ zoomed: 2 })
    const zoomed = stations()
    const finger = pointerOn(drawing, 'touch', 1)

    // Shot 3.2 runs nearly north, so the finger is 10 units across from the arrow and the shot.
    finger.down(moved(arrowAt(), 10, 0))
    finger.move(moved(alongShot(1, 0.4), 10, 0))
    finger.move(moved(alongShot(1, 0.3), 10, 0))
    finger.up(moved(alongShot(1, 0.3), 10, 0))

    expect(arrowPlace()).toEqual(rounded(alongShot(1, 0.3)))
    expect(stations()).toEqual(zoomed)
  })

  it('pans the zoomed segment map with a drag that starts off the arrow, leaving the arrow on its shot', async () => {
    const user = userEvent.setup()
    const drawing = await openWithArrow({ zoomed: 2, user })
    const zoomed = stations()
    const start = shotMiddle(0)

    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: start },
      { coords: moved(start, 10, -10) },
      { coords: moved(start, 20, -30) },
      { keys: '[/MouseLeft]' },
    ])

    expect(stations()).toEqual(shifted(zoomed, 20, -30))
    expect(arrowPlace()).toEqual(rounded(shotMiddle(1)))
    expect(wouldPrompt()).toBe(false)
  })

  it('zooms with two fingers, the first on the arrow, leaving the arrow on its shot', async () => {
    const drawing = await openWithArrow()
    const fittedSpacing = spacing()
    const first = pointerOn(drawing, 'touch', 1)
    const second = pointerOn(drawing, 'touch', 2)
    const arrow = arrowAt()

    first.down(arrow)
    second.down(moved(arrow, 0, 40))
    first.move(moved(arrow, 0, -20))

    expect(spacing()).toBeCloseTo(fittedSpacing * 1.5)
    expect(arrowPlace()).toEqual(rounded(shotMiddle(1)))
    expect(wouldPrompt()).toBe(false)
  })
})
