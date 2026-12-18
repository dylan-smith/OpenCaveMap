import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { jsonResponse } from '../../test/mockFetch'
import {
  inMapMode,
  mockApi,
  openNewSegment,
  openSavedSegment,
  savedSegment,
  smallMap,
  wideScreen,
  wouldPrompt,
} from '../fixtures'
import {
  draggableDrawing,
  highlighted,
  moved,
  openZoomedSegment,
  pointerOn,
  shifted,
  shotMiddle,
  stations,
} from '../map/fixtures'
import { roundLength } from '../readings'
import { highlightedRows } from './fixtures'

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

const addButton = () =>
  screen.getByRole('button', { name: 'Add unsurveyed line' })
const guideText = () => screen.queryByTestId('segment-map-placing-text')
const guide = () => screen.queryByTestId('segment-map-placing-guide')
const stubs = () => screen.queryAllByTestId('segment-map-unsurveyed-line')

describe('placing an unsurveyed line on the segment map in map mode', () => {
  it('places one with the button and two clicks, beside the nearest shot, and sends it on save', async () => {
    const user = userEvent.setup()
    const sent: unknown[] = []
    wideScreen()
    mockApi({
      onReplace: (body) => {
        sent.push(body)
        return Promise.resolve(jsonResponse(savedSegment()))
      },
    })
    await openSavedSegment()
    const drawing = draggableDrawing(3)
    // Shot 3.2 runs nearly north, so this is 20 units to the east of its middle.
    const start = moved(shotMiddle(1), 20, 0)
    const aim = moved(start, 30, 0)

    await user.click(addButton())
    expect(addButton()).toHaveAttribute('aria-pressed', 'true')
    await user.pointer({ target: drawing, coords: start })
    const distance = guideText()?.textContent
    expect(distance).toMatch(/^\d+(\.\d+)? m$/)
    expect(highlighted(3).shots).toEqual([1])
    expect(highlightedRows()).toEqual(['Shot 3.2'])

    await user.pointer({ keys: '[MouseLeft]', target: drawing, coords: start })
    await user.pointer({ target: drawing, coords: aim })
    expect(guideText()).toHaveTextContent('90°')

    await user.pointer({ keys: '[MouseLeft]', target: drawing, coords: aim })
    expect(guide()).toBeNull()
    expect(stubs()).toHaveLength(1)
    expect(addButton()).toHaveAttribute('aria-pressed', 'false')
    expect(wouldPrompt()).toBe(true)

    // Placing has ended, so another click places nothing: on the new line's far end it opens its panel.
    await user.pointer({ keys: '[MouseLeft]', target: drawing, coords: aim })
    expect(stubs()).toHaveLength(1)
    expect(
      screen.getByRole('dialog', { name: 'Unsurveyed line off Shot 3.2' }),
    ).toBeVisible()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    await user.click(screen.getByRole('button', { name: 'Save segment' }))
    expect(sent).toMatchObject([
      {
        shots: [
          { id: 201, unsurveyedLines: [] },
          {
            id: 202,
            unsurveyedLines: [
              {
                id: null,
                position: expect.closeTo(0.5, 1) as number,
                offsetDistance: expect.any(Number) as number,
                offsetDirection: expect.closeTo(89.5, 1) as number,
                direction: expect.closeTo(90, 1) as number,
                note: '',
              },
            ],
          },
        ],
      },
    ])
    // The distance the guide showed is the one saved, as the segment map rounds a distance.
    const [saved] = sent as {
      shots: { unsurveyedLines: { offsetDistance: number }[] }[]
    }[]
    expect(distance).toBe(
      `${roundLength(saved.shots[1].unsurveyedLines[0].offsetDistance, 'metric')} m`,
    )
  })

  it('cancels with Escape while aiming, and with the button again while choosing the start, leaving nothing', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()
    const drawing = draggableDrawing(3)
    const start = moved(shotMiddle(1), 20, 0)

    await user.click(addButton())
    await user.pointer({ keys: '[MouseLeft]', target: drawing, coords: start })
    await user.pointer({ target: drawing, coords: moved(start, 30, 0) })
    await user.keyboard('{Escape}')

    // Escape ends placing, not map mode.
    expect(inMapMode()).toBe(true)
    expect(guide()).toBeNull()
    expect(addButton()).toHaveAttribute('aria-pressed', 'false')

    await user.click(addButton())
    await user.pointer({ target: drawing, coords: start })
    await user.click(addButton())

    expect(guide()).toBeNull()
    expect(addButton()).toHaveAttribute('aria-pressed', 'false')
    expect(stubs()).toHaveLength(0)
    expect(wouldPrompt()).toBe(false)
  })

  it('disables the button while the segment map draws no shot', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openNewSegment()

    await user.click(smallMap())

    expect(addButton()).toBeDisabled()
  })

  it('places one by touch, a press, slide and lift for each step, without panning, and pans again afterwards', async () => {
    await openZoomedSegment()
    const zoomed = stations()
    const drawing = draggableDrawing(3)
    const finger = pointerOn(drawing, 'touch', 1)
    const start = moved(shotMiddle(1), 20, 0)
    const aim = moved(start, 0, -30)

    act(() => addButton().click())
    finger.down(moved(start, 10, 10))
    finger.move(start)
    expect(guideText()?.textContent).toMatch(/ m$/)
    finger.up(start)
    finger.down(moved(start, 10, 0))
    finger.move(aim)
    expect(guideText()).toHaveTextContent('0°')
    finger.up(aim)

    expect(stubs()).toHaveLength(1)
    expect(guide()).toBeNull()
    expect(stations()).toEqual(zoomed)

    // Off the line just placed, which a press on would drag.
    const panning = pointerOn(drawing, 'touch', 2)
    const off = shotMiddle(0)
    panning.down(off)
    panning.move(moved(off, 20, -30))
    panning.up(moved(off, 20, -30))

    expect(stations()).toEqual(shifted(zoomed, 20, -30))
  })
})
