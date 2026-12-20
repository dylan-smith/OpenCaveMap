import { describe, expect, it } from 'vitest'
import { toDraft } from './segmentDraft'
import { shotMenu } from './shotMenuState'

// Two stations and the jump shot between them. Row keys come from a counter, so the table names the shot by position.
const draft = toDraft({
  id: 12,
  number: 3,
  surveyDate: '2026-11-21',
  name: 'Side passage',
  note: null,
  unitSystem: 'metric',
  stations: [
    {
      id: 101,
      depth: 3,
      note: null,
      openWater: false,
      stationType: 'none',
      connections: [],
    },
    {
      id: 102,
      depth: 12,
      note: null,
      openWater: false,
      stationType: 'none',
      connections: [],
    },
  ],
  shots: [
    {
      id: 201,
      distance: 30,
      azimuth: 45,
      type: 'jump',
      note: null,
      unsurveyedLines: [],
      lineMarkers: [],
    },
  ],
})
const shot = draft.shots[0].key
const at = { x: 120, y: 80 }
const fraction = 0.25

describe('shotMenu', () => {
  it.each([
    ['nothing with no draft', null, { row: shot, at, fraction }, null],
    ['nothing with no menu opened', draft, null, null],
    [
      'the opened shot’s label and its item for the shot’s type, where it was opened',
      draft,
      { row: shot, at, fraction },
      {
        row: shot,
        label: 'Shot 3.1',
        item: { text: 'Mark as permanent shot', type: 'permanent' },
        at,
        fraction,
      },
    ],
    [
      'nothing for a shot gone from the draft',
      draft,
      { row: 'row-removed', at, fraction },
      null,
    ],
  ])('shows %s', (_, from, place, expected) => {
    // Its items that add a line marker, and their order, are shown by the route tests.
    const menu = shotMenu(from, place)
    expect(menu && { ...menu, additions: undefined }).toEqual(expected)
  })
})
