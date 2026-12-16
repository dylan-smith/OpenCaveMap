import { describe, expect, it } from 'vitest'
import type { LineMarker, Segment } from '../api'
import { toDraft } from './segmentDraft'
import { stationChangeWords } from './stationChange'

function arrows(count: number): LineMarker[] {
  return Array.from({ length: count }, (_, index) => ({
    id: 300 + index,
    position: 0.5,
    direction: 'towardsTo',
    colour: 'red',
    note: null,
  }))
}

// Segment 3, with stations 3.0 to 3.2 joined by shots 3.1 and 3.2, and this many arrows on each shot.
function draftWithArrows(onShots: readonly number[]) {
  const segment: Segment = {
    id: 12,
    number: 3,
    surveyDate: '2026-11-21',
    name: null,
    note: null,
    unitSystem: 'metric',
    stations: [101, 102, 103].map((id) => ({ id, depth: 3, note: null })),
    shots: onShots.map((count, index) => ({
      id: 201 + index,
      distance: 10,
      azimuth: 90,
      type: 'permanent' as const,
      note: null,
      lineMarkers: arrows(count),
    })),
  }
  return toDraft(segment)
}

// The station change dialog's lines about arrows, in the order it shows them. The other lines are the route test's.
describe('stationChangeWords', () => {
  it.each([
    ['inserting after 3.0', 'insert', 0, [0, 2], []],
    [
      'inserting after 3.0',
      'insert',
      0,
      [2, 0],
      [
        'The 2 arrows on Shot 3.1 will stay on it, the same fraction of the way along, so check them too.',
      ],
    ],
    [
      'inserting after 3.0',
      'insert',
      0,
      [1, 0],
      [
        'The arrow on Shot 3.1 will stay on it, the same fraction of the way along, so check it too.',
      ],
    ],
    ['inserting after the last station', 'insert', 2, [3, 3], []],
    [
      'removing the first station',
      'remove',
      0,
      [2, 5],
      ['The 2 arrows on Shot 3.1 will be removed.'],
    ],
    [
      'removing a station in the middle',
      'remove',
      1,
      [1, 3],
      [
        'The arrow on Shot 3.1 will be removed.',
        'The 3 arrows on Shot 3.2 will stay on it, the same fraction of the way along, so check them too.',
      ],
    ],
    [
      'removing the last station',
      'remove',
      2,
      [4, 1],
      ['The arrow on Shot 3.2 will be removed.'],
    ],
    ['removing a station in the middle', 'remove', 1, [0, 0], []],
  ] as const)(
    'says what %s does to arrows (%s at %i, with arrows on the shots %j)',
    (_change, action, index, onShots, lines) => {
      const { effects } = stationChangeWords(
        draftWithArrows(onShots),
        action,
        index,
      )

      expect(effects.filter((effect) => effect.includes('arrow'))).toEqual(
        lines,
      )
    },
  )

  it('puts each line about arrows after the line about its shot', () => {
    const { effects } = stationChangeWords(draftWithArrows([1, 2]), 'remove', 1)

    expect(effects).toEqual([
      'Station 3.1 will be removed, and so will Shot 3.1, the shot from Station 3.0 to it.',
      'The arrow on Shot 3.1 will be removed.',
      'Shot 3.2, which runs from Station 3.1 to Station 3.2, will run from Station 3.0 to Station 3.2 instead. It will be flagged so you can check its distance and azimuth.',
      'The 2 arrows on Shot 3.2 will stay on it, the same fraction of the way along, so check them too.',
      'The stations and shots after them will be renumbered.',
    ])
  })
})
