import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import {
  mockApi,
  openSavedSegment,
  savedSegment,
  wideScreen,
  wouldPrompt,
} from '../fixtures'
import {
  draggableDrawing,
  highlighted,
  moved,
  pointerOn,
  shotMiddle,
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

// Where an unsurveyed line is placed and heads, as saved: 2 m east of halfway along shot 3.2, heading east.
const saved = {
  id: 401,
  position: 0.5,
  offsetDistance: 2,
  offsetDirection: 90,
  direction: 90,
  note: 'Red line',
}

// Saved segment 3 in map mode, with that unsurveyed line off shot 3.2. Each saved segment sent is kept in sent.
// Returns the segment map's drawing, able to capture the pointer.
async function openWithUnsurveyedLine(sent: unknown[] = []) {
  wideScreen()
  const segment = savedSegment()
  mockApi({
    saved: {
      ...segment,
      shots: [
        segment.shots[0],
        { ...segment.shots[1], unsurveyedLines: [saved] },
      ],
    },
    onReplace: (body) => {
      sent.push(body)
      return Promise.resolve(new Response(JSON.stringify(savedSegment())))
    },
  })
  await openSavedSegment()
  return draggableDrawing(3)
}

// Where the segment map draws the unsurveyed line's stub, from its start to its far end, in the form the pointer takes.
function stub() {
  const [line] = screen.getAllByTestId('segment-map-unsurveyed-line')
  const at = (name: string) => Number(line.getAttribute(name))
  return {
    start: { clientX: at('x1'), clientY: at('y1') },
    end: { clientX: at('x2'), clientY: at('y2') },
  }
}

const guideText = () =>
  screen.queryByTestId('segment-map-placing-text')?.textContent

describe('dragging an unsurveyed line on the segment map in map mode', () => {
  it('moves it by its start beside the shot then nearest, showing the distance, and sends it on save', async () => {
    const user = userEvent.setup()
    const sent: unknown[] = []
    const drawing = await openWithUnsurveyedLine(sent)
    const { start } = stub()
    // Shot 3.1 runs north-east, so this is beside its middle, to the south-east.
    const beside = moved(shotMiddle(0), 10, 10)

    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: start },
      { coords: moved(start, -20, 0) },
      { coords: beside },
    ])
    expect(guideText()).toMatch(/^\d+(\.\d+)? m$/)
    expect(highlighted(3).shots).toEqual([0])
    await user.pointer({ keys: '[/MouseLeft]' })

    expect(guideText()).toBeUndefined()
    expect(highlighted(3).shots).toEqual([])
    expect(stub().start.clientX).toBeCloseTo(beside.clientX)
    expect(stub().start.clientY).toBeCloseTo(beside.clientY)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(wouldPrompt()).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Save segment' }))
    expect(sent).toMatchObject([
      {
        shots: [
          {
            id: 201,
            unsurveyedLines: [
              {
                id: 401,
                position: expect.closeTo(0.5) as number,
                direction: 90,
                note: 'Red line',
              },
            ],
          },
          { id: 202, unsurveyedLines: [] },
        ],
      },
    ])
  })

  it('re-aims it by its far end, showing the direction in whole degrees, keeping its start, and sends it on save', async () => {
    const user = userEvent.setup()
    const sent: unknown[] = []
    const drawing = await openWithUnsurveyedLine(sent)
    const { start, end } = stub()

    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: end },
      { coords: moved(start, 0, -40) },
    ])
    expect(guideText()).toBe('0°')
    await user.pointer({ keys: '[/MouseLeft]' })

    expect(stub().start).toEqual(start)
    await user.click(screen.getByRole('button', { name: 'Save segment' }))
    expect(sent).toMatchObject([
      {
        shots: [
          { unsurveyedLines: [] },
          { unsurveyedLines: [{ ...saved, direction: 0 }] },
        ],
      },
    ])
  })

  it('opens its panel after a press on it that moves less than the drag threshold, leaving it where it was', async () => {
    const user = userEvent.setup()
    const drawing = await openWithUnsurveyedLine()
    const before = stub()

    await user.pointer([
      { keys: '[MouseLeft>]', target: drawing, coords: before.start },
      { coords: moved(before.start, 3, 0) },
      { keys: '[/MouseLeft]' },
    ])

    expect(
      screen.getByRole('dialog', { name: 'Unsurveyed line off Shot 3.2' }),
    ).toBeInTheDocument()
    expect(stub()).toEqual(before)
  })

  it('moves it with a finger, and puts it back where it was when the drag is cancelled', async () => {
    const drawing = await openWithUnsurveyedLine()
    const before = stub()
    const finger = pointerOn(drawing, 'touch', 1)

    finger.down(before.start)
    finger.move(moved(before.start, 0, 30))
    expect(stub().start.clientY).toBeCloseTo(before.start.clientY + 30)
    fireEvent.pointerCancel(drawing, { pointerId: 1, pointerType: 'touch' })

    expect(stub()).toEqual(before)
    expect(wouldPrompt()).toBe(false)
  })
})
