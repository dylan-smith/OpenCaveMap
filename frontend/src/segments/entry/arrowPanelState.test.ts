import { describe, expect, it } from 'vitest'
import { arrowPanel } from './arrowPanelState'
import { toDraft } from './segmentDraft'

// Segment 3: two stations and the shot between them, with a white arrow on it.
const draft = toDraft({
  id: 12,
  number: 3,
  surveyDate: '2026-11-21',
  name: null,
  note: null,
  unitSystem: 'metric',
  stations: [
    { id: 101, depth: 3, note: null },
    { id: 102, depth: 12, note: null },
  ],
  shots: [
    {
      id: 201,
      distance: 30,
      azimuth: 45,
      type: 'permanent',
      note: null,
      lineMarkers: [
        {
          id: 301,
          position: 0.5,
          direction: 'towardsTo',
          colour: 'white',
          note: 'Exit',
        },
      ],
    },
  ],
})
const arrow = draft.shots[0].lineMarkers[0].key
const at = { x: 40, y: 60 }

describe('arrowPanel', () => {
  it('shows the arrow, its shot’s row and where it is anchored', () => {
    expect(arrowPanel(draft, { arrow, at })).toEqual({
      arrow,
      shotRow: draft.shots[0].key,
      heading: 'Arrow on Shot 3.1',
      direction: 'towardsTo',
      colour: 'white',
      note: 'Exit',
      directions: [
        { value: 'towardsFrom', label: 'Points towards Station 3.0' },
        { value: 'towardsTo', label: 'Points towards Station 3.1' },
      ],
      at,
    })
  })

  it.each([
    ['no panel is open', draft, null],
    ['its arrow has gone', draft, { arrow: 'line-marker-removed', at }],
    ['no segment is loaded', null, { arrow, at }],
  ])('shows nothing when %s', (_, from, place) => {
    expect(arrowPanel(from, place)).toBeNull()
  })
})
