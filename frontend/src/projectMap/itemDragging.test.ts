import { describe, expect, it } from 'vitest'
import { lineMarkerChanges } from './dragChanges'
import { projectMap } from './fixtures'
import { draggedItem, withDraggedItem } from './itemDragging'
import { itemsOf } from './shotItems'

const segments = projectMap().groups.flatMap((group) => group.segments)
// Where a drag took the arrow, on segment 1's second shot.
const from = { shotId: 1001, position: 0.5 }

describe('draggedItem', () => {
  it.each([
    [
      'the item, on the segment that has it',
      'line-marker-301',
      { shotId: 1200, position: 0.5 },
      10,
    ],
    ['nothing once it is put back', 'line-marker-301', from, undefined],
    [
      'nothing once it has gone',
      'line-marker-9',
      { shotId: 1000, position: 0.5 },
      undefined,
    ],
  ])('gives %s', (_, key, to, segmentId) => {
    expect(
      draggedItem(segments, 'lineMarkers', { key, to, from }, lineMarkerChanges)
        ?.segment.id,
    ).toBe(segmentId)
  })
})

describe('withDraggedItem', () => {
  it('has the item on the shot the drag has it on, alone, of any segment', () => {
    const laidOut = segments.map((segment) => ({ segment, positions: [] }))

    const shown = withDraggedItem(
      laidOut,
      'lineMarkers',
      { key: 'line-marker-301', to: { shotId: 1200, position: 0.25 }, from },
      lineMarkerChanges,
    )

    expect(
      shown.map(({ segment }) =>
        segment.shots.map((shot) =>
          itemsOf(shot, 'lineMarkers').map(({ id, position }) => [
            id,
            position,
          ]),
        ),
      ),
    ).toEqual([[[], []], [[[301, 0.25]]]])
  })
})
