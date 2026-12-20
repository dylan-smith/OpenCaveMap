import { describe, expect, it } from 'vitest'
import type {
  LineMarker,
  Segment,
  StationConnection,
  UnsurveyedLine,
} from '../api'
import { toDraft } from './segmentDraft'
import { stationChangeWords } from './stationChange'

function arrows(count: number): LineMarker[] {
  return Array.from({ length: count }, (_, index) => ({
    id: 300 + index,
    position: 0.5,
    type: 'arrow',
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

// How many arrows and unsurveyed lines one shot has, none when left out.
type OnShot = { arrows?: number; unsurveyedLines?: number }

// The labels of the stations each of stations 3.0 to 3.2 is connected to, none when left out.
type Connected = readonly (readonly string[])[]

function connectionsTo(labels: readonly string[] = []): StationConnection[] {
  return labels.map((label, index) => {
    const [segmentNumber, position] = label.split('.').map(Number)
    return { stationId: 500 + index, segmentNumber, position }
  })
}

// Segment 3, with stations 3.0 to 3.2 joined by shots 3.1 and 3.2, each with what its record says is on it, and each
// station with its connections.
function draftWithShots(
  onShots: readonly OnShot[] = [{}, {}],
  connected: Connected = [],
) {
  const segment: Segment = {
    id: 12,
    number: 3,
    surveyDate: '2026-11-21',
    name: null,
    note: null,
    unitSystem: 'metric',
    stations: [101, 102, 103].map((id, index) => ({
      id,
      depth: 3,
      note: null,
      openWater: false,
      stationType: 'none',
      connections: connectionsTo(connected.at(index)),
    })),
    shots: onShots.map((onShot, index) => ({
      id: 201 + index,
      distance: 10,
      azimuth: 90,
      type: 'permanent' as const,
      note: null,
      unsurveyedLines: unsurveyedLines(onShot.unsurveyedLines ?? 0),
      lineMarkers: arrows(onShot.arrows ?? 0),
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
      expect(stationChangeWords(draftWithShots(), action, index)).toEqual({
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
      [{ arrows: 0 }, { arrows: 2 }],
      [],
    ],
    [
      'inserting after 3.0, with 2 arrows on the re-routed shot',
      'insert',
      0,
      [{ arrows: 2 }, { arrows: 0 }],
      [
        'The 2 arrows on Shot 3.1 will stay on the shot, the same fraction of the way along, so check them too.',
      ],
    ],
    [
      'inserting after 3.0, with 1 arrow on the re-routed shot',
      'insert',
      0,
      [{ arrows: 1 }, { arrows: 0 }],
      [
        'The arrow on Shot 3.1 will stay on the shot, the same fraction of the way along, so check it too.',
      ],
    ],
    [
      'inserting after the last station',
      'insert',
      2,
      [{ arrows: 3 }, { arrows: 3 }],
      [],
    ],
    [
      'removing the first station',
      'remove',
      0,
      [{ arrows: 2 }, { arrows: 5 }],
      ['The 2 arrows on Shot 3.1 will be removed.'],
    ],
    [
      'removing a station in the middle',
      'remove',
      1,
      [{ arrows: 1 }, { arrows: 3 }],
      [
        'The arrow on Shot 3.1 will be removed.',
        'The 3 arrows on Shot 3.2 will stay on the shot, the same fraction of the way along, so check them too.',
      ],
    ],
    [
      'removing the last station',
      'remove',
      2,
      [{ arrows: 4 }, { arrows: 1 }],
      ['The arrow on Shot 3.2 will be removed.'],
    ],
  ] as const)(
    'says what %s will do to arrows',
    (_change, action, index, onShots, lines) => {
      const { effects } = stationChangeWords(
        draftWithShots(onShots),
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
      [{ unsurveyedLines: 2 }, { unsurveyedLines: 1 }],
      [],
    ],
    [
      'removing the first station',
      'remove',
      0,
      [{ unsurveyedLines: 1 }, { unsurveyedLines: 3 }],
      ['The unsurveyed line off Shot 3.1 will be removed.'],
    ],
    [
      'removing a station in the middle',
      'remove',
      1,
      [{ unsurveyedLines: 2 }, { unsurveyedLines: 1 }],
      ['The 2 unsurveyed lines off Shot 3.1 will be removed.'],
    ],
    [
      'removing a station in the middle, with none on the removed shot',
      'remove',
      1,
      [{ unsurveyedLines: 0 }, { unsurveyedLines: 4 }],
      [],
    ],
    [
      'removing the last station',
      'remove',
      2,
      [{ unsurveyedLines: 1 }, { unsurveyedLines: 3 }],
      ['The 3 unsurveyed lines off Shot 3.2 will be removed.'],
    ],
  ] as const)(
    'says what %s will do to unsurveyed lines',
    (_change, action, index, onShots, lines) => {
      const { effects } = stationChangeWords(
        draftWithShots(onShots),
        action,
        index,
      )

      expect(effects.filter((effect) => effect.includes('unsurveyed'))).toEqual(
        lines,
      )
    },
  )

  // The lines about connections. Only the removed station's own connections go, and inserting removes none.
  it.each([
    [
      'removing the first station, connected to 1.4',
      'remove',
      0,
      [['1.4']],
      ['The connection to Station 1.4 will be removed.'],
    ],
    [
      'removing a station in the middle, connected to 2.0 and 4.0',
      'remove',
      1,
      [['1.4'], ['2.0', '4.0'], ['5.2']],
      [
        'The connection to Station 2.0 will be removed.',
        'The connection to Station 4.0 will be removed.',
      ],
    ],
    [
      'removing the last station, connected to 5.2',
      'remove',
      2,
      [[], [], ['5.2']],
      ['The connection to Station 5.2 will be removed.'],
    ],
    [
      'removing an unconnected station between connected ones',
      'remove',
      1,
      [['1.4'], [], ['5.2']],
      [],
    ],
    [
      'inserting after a connected station',
      'insert',
      1,
      [['1.4'], ['2.0'], ['5.2']],
      [],
    ],
  ] as const)(
    'says what %s will do to connections',
    (_change, action, index, connected, lines) => {
      const { effects } = stationChangeWords(
        draftWithShots(undefined, connected),
        action,
        index,
      )

      expect(effects.filter((effect) => effect.includes('connection'))).toEqual(
        lines,
      )
    },
  )

  it('says which connections go after what goes with the removed shot, and before the shot that is re-routed', () => {
    expect(
      stationChangeWords(
        draftWithShots([{ unsurveyedLines: 1 }, {}], [[], ['2.0']]),
        'remove',
        1,
      ).effects,
    ).toEqual([
      'Station 3.1 will be removed, and so will Shot 3.1, the shot from Station 3.0 to it.',
      'The unsurveyed line off Shot 3.1 will be removed.',
      'The connection to Station 2.0 will be removed.',
      `Shot 3.2, which runs from Station 3.1 to Station 3.2, will run from Station 3.0 to Station 3.2 instead. ${flagged}`,
      'The stations and shots after them will be renumbered.',
    ])
  })

  it('says what goes with a removed shot after the line about the shot, the arrows before the unsurveyed lines', () => {
    expect(
      stationChangeWords(
        draftWithShots([{}, { arrows: 1, unsurveyedLines: 2 }]),
        'remove',
        2,
      ).effects,
    ).toEqual([
      'Station 3.2 will be removed, and so will Shot 3.2, the shot from Station 3.1 to it.',
      'The arrow on Shot 3.2 will be removed.',
      'The 2 unsurveyed lines off Shot 3.2 will be removed.',
    ])
  })

  it('puts each line about arrows straight after the line about its shot', () => {
    const { effects } = stationChangeWords(
      draftWithShots([{ arrows: 1 }, { arrows: 2 }]),
      'remove',
      1,
    )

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
