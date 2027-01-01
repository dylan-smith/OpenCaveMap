import { describe, expect, it } from 'vitest'
import type { ProjectMapSegment, ProjectMapShot } from './api'
import { groupOf, mapSegment, mapStation } from './fixtures'
import { addItem, changeSegmentItem } from './shotChanges'

const line = (id: number): ProjectMapShot['unsurveyedLines'][number] => ({
  id,
  position: 0.5,
  offsetDistance: 2,
  offsetDirection: 0,
  direction: 90,
  note: null,
})

// Segment 1's shots 1000 and 1001, with unsurveyed lines 1 to 3 on the first and 4 on the second.
const segment = mapSegment(10, 1, [
  mapStation(101, 0, 0),
  mapStation(102, 20, 0),
  mapStation(103, 20, 15),
])
segment.shots[0].unsurveyedLines = [line(1), line(2), line(3)]
segment.shots[1].unsurveyedLines = [line(4)]

const linesOf = ({ shots }: ProjectMapSegment) =>
  shots.map(({ unsurveyedLines }) => unsurveyedLines)

describe('addItem', () => {
  const map = {
    unitSystem: 'metric' as const,
    groups: [groupOf(segment)],
    connections: [],
  }
  const item = { ...line(0), id: 'new-1' as const, shotId: 1001 }

  it.each([
    ['adds an item after its shot’s others, with the id given', 5, [4, 5]],
    ['leaves a shot that has the item already as it is', 4, [4]],
  ])('%s', (_, id, expected) => {
    const added = addItem(map, 'unsurveyedLines', item, id)

    expect(linesOf(added.groups[0].segments[0])).toEqual([
      [line(1), line(2), line(3)],
      expected.map(line),
    ])
  })
})

describe('changeSegmentItem', () => {
  it.each([
    [
      'changes an item in its place among its shot’s others',
      2,
      { note: 'Exit' },
      [[line(1), { ...line(2), note: 'Exit' }, line(3)], [line(4)]],
    ],
    [
      'moves an item after the others of another shot, with its other changes',
      2,
      { shotId: 1001, position: 0.1 },
      [
        [line(1), line(3)],
        [line(4), { ...line(2), position: 0.1 }],
      ],
    ],
    [
      'leaves a segment without the item as it is',
      9,
      { note: 'Exit' },
      [[line(1), line(2), line(3)], [line(4)]],
    ],
  ])('%s', (_, id, changes, expected) => {
    const changed = changeSegmentItem(segment, 'unsurveyedLines', id, changes)

    expect(linesOf(changed)).toEqual(expected)
  })
})
