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
  segmentWithUnsurveyedLine,
  wideScreen,
} from '../fixtures'
import { shotMiddle } from '../map/fixtures'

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
  it('draws a saved unsurveyed line on the segment map in edit mode and in map mode, and saves it back unchanged', async () => {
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
        {
          id: 201,
          unsurveyedLines: [
            {
              id: 401,
              position: 0.5,
              offsetDistance: 0,
              offsetDirection: 90,
              direction: 0,
              note: 'Red line',
            },
          ],
        },
        { id: 202, unsurveyedLines: [] },
      ],
    })
  })
})
