import { describe, expect, it } from 'vitest'
import { toDraft } from './segmentDraft'
import { unsurveyedLinePanel } from './unsurveyedLinePanelState'

// Segment 3: two stations and the shot between them, with an unsurveyed line off it.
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
      lineMarkers: [],
      unsurveyedLines: [
        {
          id: 401,
          position: 0.5,
          offsetDistance: 3,
          offsetDirection: 90,
          direction: 45,
          note: 'Red line',
        },
      ],
    },
  ],
})
const line = draft.shots[0].unsurveyedLines[0].key
const at = { x: 40, y: 60 }

describe('unsurveyedLinePanel', () => {
  // Its heading and text are worded by unsurveyedLineWording.
  it('shows the line, its shot’s row, its note and where it is anchored', () => {
    expect(unsurveyedLinePanel(draft, { key: line, at })).toMatchObject({
      key: line,
      shotRow: draft.shots[0].key,
      note: 'Red line',
      at,
    })
  })

  it.each([
    ['no panel is open', draft, null],
    ['its line has gone', draft, { key: 'unsurveyed-line-removed', at }],
    ['no segment is loaded', null, { key: line, at }],
  ])('shows nothing when %s', (_, from, place) => {
    expect(unsurveyedLinePanel(from, place)).toBeNull()
  })
})
