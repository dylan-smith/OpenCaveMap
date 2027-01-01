import { describe, expect, it } from 'vitest'
import { projectMap } from './fixtures'
import { droppedItem, withDraggedItem } from './itemDragging'
import { itemsOf } from './shotItems'

// Segment 1, whose id is 10, with the arrow on its second shot, and segment 3, whose id is 12.
const laidOut = projectMap().groups.flatMap(({ segments }) =>
  segments.map((segment) => ({ segment, positions: [] })),
)
const key = 'line-marker-301'

describe('withDraggedItem', () => {
  it('has the item on the shot the drag has it on, alone, of any segment', () => {
    const shown = withDraggedItem(laidOut, 'lineMarkers', {
      key,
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

describe('droppedItem', () => {
  it.each([
    ['onto another segment', { shotId: 1200, position: 0.25 }, 12],
    ['onto another shot of its segment', { shotId: 1000, position: 0.25 }, 10],
    ['onto a shot that has gone, on its segment still', { shotId: 9 }, 10],
  ])('is the item where it is stored, dropped %s', (_, changes, droppedOn) => {
    expect(droppedItem(laidOut, 'lineMarkers', { key, changes })).toMatchObject(
      {
        segment: { id: 10 },
        found: { item: { id: 301, shotId: 1001, position: 0.5 }, shot: 1 },
        changes,
        droppedOn,
      },
    )
  })

  it.each([
    ['for a drag that changes nothing', null],
    [
      'once the item has gone',
      { key: 'line-marker-9', changes: { shotId: 1200 } },
    ],
  ])('is nothing %s', (_, drag) => {
    expect(droppedItem(laidOut, 'lineMarkers', drag)).toBeNull()
  })
})
