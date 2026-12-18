import { describe, expect, it } from 'vitest'
import type { LineMarker, Segment, UnsurveyedLine } from '../api'
import { toDraft } from './segmentDraft'
import { stationChangeWords } from './stationChange'

function arrows(count: number): LineMarker[] {
  return Array.from({ length: count }, (_, index) => ({
    id: 300 + index,
    position: 0.5,
    direction: 'towardsTo',
    color: 'red',
    note: null,
  }))
}

function unsurveyedLines(count: number): UnsurveyedLine[] {
  return Array.from({ length: count }, (_, index) => ({
    id: 400 + index,
    position: 0.5,
    offsetDistance: 3,
    offsetDirection: 0,
    direction: 45,
    note: null,
  }))
}

// Segment 3, with stations 3.0 to 3.2 joined by shots 3.1 and 3.2, and this many arrows and unsurveyed lines on each
// shot.
function draftWithArrows(
  onShots: readonly number[] = [0, 0],
  unsurveyedOnShots: readonly number[] = [0, 0],
) {
  const segment: Segment = {
    id: 12,
    number: 3,
    surveyDate: '2026-11-21',
    name: null,
    note: null,
    unitSystem: 'metric',
    stations: [101, 102, 103].map((id) => ({
      id,
      depth: 3,
      note: null,
      openWater: false,
    })),
    shots: onShots.map((count, index) => ({
      id: 201 + index,
      distance: 10,
      azimuth: 90,
      type: 'permanent' as const,
      note: null,
      unsurveyedLines: unsurveyedLines(unsurveyedOnShots[index]),
      lineMarkers: arrows(count),
    })),
  }
  return toDraft(segment)
}

const flagged = 'It will be flagged so you can check its distance and azimuth.'

describe('stationChangeWords', () => {
  it.each([
    [
      'inserting after a station with a shot leaving it',
      'insert',
      0,
      'Insert a station after Station 3.0?',
      [
        'A new station will be added after Station 3.0, with a new shot from Station 3.0 to it.',
        `Shot 3.1, which runs from Station 3.0 to Station 3.1, will run from the new station to Station 3.1 instead. ${flagged}`,
        'The stations and shots after the new ones will be renumbered.',
      ],
    ],
    [
      'inserting after the last station',
      'insert',
      2,
      'Insert a station after Station 3.2?',
      [
        'A new station will be added after Station 3.2, with a new shot from Station 3.2 to it.',
      ],
    ],
    [
      'removing a station in the middle',
      'remove',
      1,
      'Remove Station 3.1?',
      [
        'Station 3.1 will be removed, and so will Shot 3.1, the shot from Station 3.0 to it.',
        `Shot 3.2, which runs from Station 3.1 to Station 3.2, will run from Station 3.0 to Station 3.2 instead. ${flagged}`,
        'The stations and shots after them will be renumbered.',
      ],
    ],
    [
      'removing the first station',
      'remove',
      0,
      'Remove Station 3.0?',
      [
        'Station 3.0 will be removed, and so will Shot 3.1, the shot from it to Station 3.1.',
        'The stations and shots after them will be renumbered.',
      ],
    ],
    [
      'removing the last station',
      'remove',
      2,
      'Remove Station 3.2?',
      [
        'Station 3.2 will be removed, and so will Shot 3.2, the shot from Station 3.1 to it.',
      ],
    ],
  ] as const)(
    'says what %s will do, with no arrows on the shots',
    (_change, action, index, title, effects) => {
      expect(stationChangeWords(draftWithArrows(), action, index)).toEqual({
        title,
        effects,
      })
    },
  )

  // The lines about arrows, in the order the dialog shows them.
  it.each([
    [
      'inserting after 3.0, with arrows only on the shot after',
      'insert',
      0,
      [0, 2],
      [],
    ],
    [
      'inserting after 3.0, with 2 arrows on the re-routed shot',
      'insert',
      0,
      [2, 0],
      [
        'The 2 arrows on Shot 3.1 will stay on the shot, the same fraction of the way along, so check them too.',
      ],
    ],
    [
      'inserting after 3.0, with 1 arrow on the re-routed shot',
      'insert',
      0,
      [1, 0],
      [
        'The arrow on Shot 3.1 will stay on the shot, the same fraction of the way along, so check it too.',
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
        'The 3 arrows on Shot 3.2 will stay on the shot, the same fraction of the way along, so check them too.',
      ],
    ],
    [
      'removing the last station',
      'remove',
      2,
      [4, 1],
      ['The arrow on Shot 3.2 will be removed.'],
    ],
  ] as const)(
    'says what %s will do to arrows',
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

  // The lines about unsurveyed lines. Those off a re-routed shot stay, and nothing is said of them.
  it.each([
    [
      'inserting after 3.0, with unsurveyed lines on both shots',
      'insert',
      0,
      [2, 1],
      [],
    ],
    [
      'removing the first station',
      'remove',
      0,
      [1, 3],
      ['The unsurveyed line off Shot 3.1 will be removed.'],
    ],
    [
      'removing a station in the middle',
      'remove',
      1,
      [2, 1],
      ['The 2 unsurveyed lines off Shot 3.1 will be removed.'],
    ],
    [
      'removing a station in the middle, with none on the removed shot',
      'remove',
      1,
      [0, 4],
      [],
    ],
    [
      'removing the last station',
      'remove',
      2,
      [1, 3],
      ['The 3 unsurveyed lines off Shot 3.2 will be removed.'],
    ],
  ] as const)(
    'says what %s will do to unsurveyed lines',
    (_change, action, index, onShots, lines) => {
      const { effects } = stationChangeWords(
        draftWithArrows([0, 0], onShots),
        action,
        index,
      )

      expect(effects.filter((effect) => effect.includes('unsurveyed'))).toEqual(
        lines,
      )
    },
  )

  it('says what goes with a removed shot after the line about the shot, the arrows before the unsurveyed lines', () => {
    expect(
      stationChangeWords(draftWithArrows([0, 1], [0, 2]), 'remove', 2).effects,
    ).toEqual([
      'Station 3.2 will be removed, and so will Shot 3.2, the shot from Station 3.1 to it.',
      'The arrow on Shot 3.2 will be removed.',
      'The 2 unsurveyed lines off Shot 3.2 will be removed.',
    ])
  })

  it('puts each line about arrows straight after the line about its shot', () => {
    const { effects } = stationChangeWords(draftWithArrows([1, 2]), 'remove', 1)

    const arrowLines = effects
      .map((effect, index) => ({ effect, index }))
      .filter(({ effect }) => effect.includes('arrow'))
    expect(arrowLines).toHaveLength(2)
    for (const { effect, index } of arrowLines) {
      const shot = /Shot \d+\.\d+/.exec(effect)?.[0] ?? 'no shot'
      expect(effects[index - 1]).toContain(shot)
      expect(effects[index - 1]).not.toContain('arrow')
    }
  })
})
