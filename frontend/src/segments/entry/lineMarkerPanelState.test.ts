import { describe, expect, it } from 'vitest'
import { lineMarkerPanel } from './lineMarkerPanelState'
import { toDraft } from './segmentDraft'

// Segment 3: two stations and the shot between them, with a white arrow, a red cookie and a yellow REM on it.
const draft = toDraft({
  id: 12,
  number: 3,
  surveyDate: '2026-11-21',
  name: null,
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
      type: 'permanent',
      note: null,
      unsurveyedLines: [],
      lineMarkers: [
        {
          id: 301,
          position: 0.5,
          type: 'arrow',
          direction: 'towardsTo',
          color: 'white',
          note: 'Exit',
        },
        {
          id: 302,
          position: 0.75,
          type: 'cookie',
          direction: null,
          color: 'red',
          note: null,
        },
        {
          id: 303,
          position: 0.9,
          type: 'rem',
          direction: null,
          color: 'yellow',
          note: 'Exit side up',
        },
      ],
    },
  ],
})
const [arrow, cookie, rem] = draft.shots[0].lineMarkers.map(({ key }) => key)
const at = { x: 40, y: 60 }

describe('lineMarkerPanel', () => {
  // Its heading and directions are worded by lineMarkerWording.
  it('shows the arrow, its direction, its shot’s row and where it is anchored', () => {
    expect(lineMarkerPanel(draft, { key: arrow, at })).toMatchObject({
      key: arrow,
      shotRow: draft.shots[0].key,
      direction: { value: 'towardsTo' },
      color: 'white',
      note: 'Exit',
      at,
    })
  })

  it.each([
    ['a cookie', cookie, 'red', ''],
    ['a REM', rem, 'yellow', 'Exit side up'],
  ])('shows %s with no direction', (_, lineMarker, color, note) => {
    expect(lineMarkerPanel(draft, { key: lineMarker, at })).toMatchObject({
      key: lineMarker,
      direction: null,
      color,
      note,
    })
  })

  it.each([
    ['no panel is open', draft, null],
    ['its arrow has gone', draft, { key: 'line-marker-removed', at }],
    ['no segment is loaded', null, { key: arrow, at }],
  ])('shows nothing when %s', (_, from, place) => {
    expect(lineMarkerPanel(from, place)).toBeNull()
  })
})
