import { describe, expect, it } from 'vitest'
import { placingCommitted } from '../segments/map/placingSteps'
import type { Placing } from '../segments/map/placingSteps'
import type { Point } from '../segments/map/stationPositions'
import { groupOf, mapSegment, mapStation } from './fixtures'
import { layOutGroups } from './groupLayout'
import { keptPlacing, onItsSegment, placingShown } from './segmentPlacing'
import { wholeDrawing } from './wholeDrawing'

// Segment 1, two shots east then north; segment 2, connected to it at its middle station and heading south; and segment
// 3 apart, one shot east. Laid out x east and y north in metres: station 1.0 at (0, -10), 1.1 and 2.0 at (20, -10), 1.2
// at (20, 0), 2.1 at (20, -40), 3.0 at (30, 0) and 3.1 at (50, 0).
const first = mapSegment(10, 1, [
  mapStation(101, 0, 0),
  mapStation(102, 20, 0),
  mapStation(103, 20, 10),
])
const second = mapSegment(11, 2, [
  mapStation(111, 20, 0),
  mapStation(112, 20, -30),
])
const third = mapSegment(12, 3, [mapStation(121, 0, 0), mapStation(122, 20, 0)])
const laidOut = layOutGroups([{ segments: [first, second] }, groupOf(third)])

// The drawing of the segments, at one of its units to a metre.
const { positions, starts } = wholeDrawing(laidOut)
const drawnAt = ({ x, y }: Point) => ({ x, y: -y })
const points = positions.map(drawnAt)

const choosing: Placing = { step: 'start', pointer: null }

// The line placed with its start at a point and aimed east of it, in metres as the segments are laid out.
function placedAt(start: Point) {
  const { placing } = placingCommitted(
    choosing,
    drawnAt(start),
    points,
    1,
    starts,
  )
  const aim = drawnAt({ ...start, x: start.x + 5 })
  const { placed } = placingCommitted(placing!, aim, points, 1, starts)
  return onItsSegment(laidOut, placed!, 'new-1')
}

describe('onItsSegment', () => {
  // Each row's shot is by its position along its segment, and its place is where along it the line is, how far off, and
  // in which direction.
  it.each([
    ['a segment’s first shot', { x: 5, y: -13 }, first, 0, [0.25, 3, 180]],
    ['its last shot', { x: 17, y: -3 }, first, 1, [0.7, 3, 270]],
    [
      'the shot of another segment at a connected point',
      { x: 18, y: -20 },
      second,
      0,
      [1 / 3, 2, 270],
    ],
    ['a segment of another group', { x: 40, y: 4 }, third, 0, [0.5, 4, 0]],
    [
      'the nearer segment in the gap between two, which no shot crosses',
      { x: 27, y: -1 },
      third,
      0,
      [0, Math.sqrt(10), 251.565],
    ],
  ])(
    'puts a new line on %s when that is nearest',
    (_, start, segment, shot, [position, offsetDistance, offsetDirection]) => {
      expect(placedAt(start)).toEqual({
        segment,
        item: {
          id: 'new-1',
          shotId: segment.shots[shot].id,
          position: expect.closeTo(position) as number,
          offsetDistance: expect.closeTo(offsetDistance) as number,
          offsetDirection: expect.closeTo(offsetDirection) as number,
          direction: expect.closeTo(90) as number,
          note: null,
        },
        shot,
      })
    },
  )
})

describe('placingShown', () => {
  const aiming: Placing = {
    step: 'aim',
    start: { shot: 3, position: 0.5, offsetDistance: 2, offsetDirection: 90 },
    pointer: { x: 1, y: 2 },
  }
  const kept = keptPlacing(laidOut, aiming)

  it('keeps a start on its own shot when the segments are laid out in another order', () => {
    const reordered = layOutGroups([
      groupOf(third),
      { segments: [first, second] },
    ])

    expect(placingShown(reordered, kept)).toEqual({
      ...aiming,
      start: { ...aiming.start, shot: 5 },
    })
  })

  it('asks for the start again when its shot has gone', () => {
    expect(placingShown(layOutGroups([groupOf(third)]), kept)).toEqual({
      step: 'start',
      pointer: { x: 1, y: 2 },
    })
  })
})
