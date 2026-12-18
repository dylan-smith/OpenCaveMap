import { describe, expect, it } from 'vitest'
import { lineMarkerPanel } from './lineMarkerPanelState'
import { toDraft } from './segmentDraft'

// Segment 3: two stations and the shot between them, with a white arrow and a red cookie on it.
const draft = toDraft({
  id: 12,
  number: 3,
  surveyDate: '2026-11-21',
  name: null,
  note: null,
  unitSystem: 'metric',
  stations: [
    { id: 101, depth: 3, note: null, openWater: false, endOfLine: false },
    { id: 102, depth: 12, note: null, openWater: false, endOfLine: false },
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
      ],
    },
  ],
})
const [arrow, cookie] = draft.shots[0].lineMarkers.map(({ key }) => key)
const at = { x: 40, y: 60 }

describe('lineMarkerPanel', () => {
  // Its heading and directions are worded by lineMarkerWording.
  it('shows the arrow, its direction, its shot’s row and where it is anchored', () => {
    expect(lineMarkerPanel(draft, { lineMarker: arrow, at })).toMatchObject({
      lineMarker: arrow,
      shotRow: draft.shots[0].key,
      direction: { value: 'towardsTo' },
      color: 'white',
      note: 'Exit',
      at,
    })
  })

  it('shows a cookie with no direction', () => {
    expect(lineMarkerPanel(draft, { lineMarker: cookie, at })).toMatchObject({
      lineMarker: cookie,
      direction: null,
      color: 'red',
      note: '',
    })
  })

  it.each([
    ['no panel is open', draft, null],
    ['its arrow has gone', draft, { lineMarker: 'line-marker-removed', at }],
    ['no segment is loaded', null, { lineMarker: arrow, at }],
  ])('shows nothing when %s', (_, from, place) => {
    expect(lineMarkerPanel(from, place)).toBeNull()
  })
})
