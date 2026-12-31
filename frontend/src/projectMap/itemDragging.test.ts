import { describe, expect, it } from 'vitest'
import { projectMap } from './fixtures'
import { draggedItem, withDraggedItem } from './itemDragging'
import { itemsOf } from './shotItems'

// Segment 1, with the arrow on its second shot, and segment 3.
const segments = projectMap().groups.flatMap((group) => group.segments)

describe('draggedItem', () => {
  it.each([
    ['the segment that has the item', 'line-marker-301', 10],
    ['nothing once it has gone', 'line-marker-9', undefined],
  ])('gives %s', (_, key, segmentId) => {
    expect(draggedItem(segments, 'lineMarkers', key)?.segment.id).toBe(
      segmentId,
    )
  })
})

describe('withDraggedItem', () => {
  it('has the item on the shot the drag has it on, alone, of any segment', () => {
    const laidOut = segments.map((segment) => ({ segment, positions: [] }))

    const shown = withDraggedItem(laidOut, 'lineMarkers', {
      key: 'line-marker-301',
      changes: { shotId: 1200, position: 0.25 },
    })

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
