import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import {
  denseList,
  inEditMode,
  inMapMode,
  mockApi,
  openSavedSegment,
  savedSegment,
  segmentWithLineOffShot,
  segmentWithUnsurveyedLine,
  wideScreen,
} from '../fixtures'
import {
  draggableDrawing,
  mapDrawing,
  shotMiddle,
  stations,
  unsurveyedLines,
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

// The unsurveyed lines the segment map draws, by where each starts, in the form the pointer takes.
function unsurveyedLineStarts() {
  return screen.queryAllByTestId('segment-map-unsurveyed-line').map((line) => ({
    clientX: Number(line.getAttribute('x1')),
    clientY: Number(line.getAttribute('y1')),
  }))
}

function expectStartsAtShotMiddle() {
  const [start] = unsurveyedLineStarts()
  expect(unsurveyedLineStarts()).toHaveLength(1)
  expect(start.clientX).toBeCloseTo(shotMiddle(0).clientX)
  expect(start.clientY).toBeCloseTo(shotMiddle(0).clientY)
}

describe('unsurveyed lines on the segment entry screen', () => {
  // What is sent of it is unsurveyedLineDraft's table. This shows only that the save sends it.
  it('draws a saved unsurveyed line on the segment map in edit mode and in map mode, and saves it with the segment', async () => {
    const user = userEvent.setup()
    wideScreen()
    let replaced: unknown
    mockApi({
      saved: segmentWithUnsurveyedLine(),
      onReplace: (body) => {
        replaced = body
        return Promise.resolve(new Response(JSON.stringify(savedSegment())))
      },
    })
    await openSavedSegment()

    // A saved segment opens in map mode on a wide screen.
    expect(inMapMode()).toBe(true)
    expectStartsAtShotMiddle()
    await user.click(denseList())
    expect(inEditMode()).toBe(true)
    expectStartsAtShotMiddle()

    await user.click(screen.getByRole('button', { name: 'Save segment' }))

    expect(replaced).toMatchObject({
      shots: [
        { id: 201, unsurveyedLines: [{ id: 401 }] },
        { id: 202, unsurveyedLines: [] },
      ],
    })
  })

  it('fits the segment map in map mode to a far-off unsurveyed line', async () => {
    wideScreen()
    // 100 m east of the middle of shot 3.2, far past the stations, which span about 30 m.
    const segment = segmentWithLineOffShot()
    const [line] = segment.shots[1].unsurveyedLines
    mockApi({
      saved: {
        ...segment,
        shots: [
          segment.shots[0],
          {
            ...segment.shots[1],
            unsurveyedLines: [{ ...line, offsetDistance: 100 }],
          },
        ],
      },
    })
    await openSavedSegment()

    expect(inMapMode()).toBe(true)
    const [, , width, height] = mapDrawing(3)
      .getAttribute('viewBox')!
      .split(' ')
      .map(Number)
    const [stub] = unsurveyedLines()
    const at = (name: string) => Number(stub.getAttribute(name))
    for (const x of [at('x1'), at('x2')]) {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThanOrEqual(width)
    }
    for (const y of [at('y1'), at('y2')]) {
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y).toBeLessThanOrEqual(height)
    }
  })

  it('keeps the fitted view while one is placed past it, and takes it in when fitted again', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()
    const drawing = draggableDrawing(3)
    const fit = screen.getByRole('button', { name: 'Fit to view' })
    const fitted = stations()
    expect(fit).toBeDisabled()

    // Started in the drawing's top-right corner and heading north, its stub runs off the top.
    const start = { clientX: 395, clientY: 5 }
    const aim = { clientX: 395, clientY: 1 }
    await user.click(
      screen.getByRole('button', { name: 'Add unsurveyed line' }),
    )
    await user.pointer({ keys: '[MouseLeft]', target: drawing, coords: start })
    await user.pointer({ keys: '[MouseLeft]', target: drawing, coords: aim })

    expect(unsurveyedLines()).toHaveLength(1)
    expect(stations()).toEqual(fitted)
    expect(Number(unsurveyedLines()[0].getAttribute('y2'))).toBeLessThan(0)
    expect(fit).toBeEnabled()

    await user.click(fit)

    expect(stations()).not.toEqual(fitted)
    expect(
      Number(unsurveyedLines()[0].getAttribute('y2')),
    ).toBeGreaterThanOrEqual(0)
    expect(fit).toBeDisabled()
  })
})
