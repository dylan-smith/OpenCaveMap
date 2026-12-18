import { screen, within } from '@testing-library/react'
import type { UnitSystem } from '../../projects/api'
import type { Segment } from '../api'
import type { Draft } from './segmentDraft'

// The station and shot rows, of the form in edit mode or the dense list in map mode, and the labels of the ones
// highlighted.
function rows() {
  return screen.getAllByTestId('segment-row')
}

export function row(label: string) {
  const found = rows().find((element) => within(element).queryByText(label))
  if (!found) {
    throw new Error(`No row ${label}`)
  }
  return found
}

export function highlightedRows() {
  return rows()
    .filter((element) => element.hasAttribute('data-highlighted'))
    .map((element) => within(element).getByText(/^(Station|Shot) /).textContent)
}

// For the draft's tests: a saved segment of three stations, the second in open water, and the two shots between
// them, the second with an arrow. The notes name the rows, so a test can tell them apart without their keys, which
// come from a counter and differ from test to test.
export function draftSegment(unitSystem: UnitSystem = 'metric'): Segment {
  return {
    id: 12,
    number: 3,
    surveyDate: '2026-11-21',
    name: 'Side passage',
    note: 'Silty',
    unitSystem,
    stations: [
      { id: 101, depth: 3, note: 'S0', openWater: false },
      { id: 102, depth: 12.345, note: 'S1', openWater: true },
      { id: 103, depth: 7, note: 'S2', openWater: false },
    ],
    shots: [
      {
        id: 201,
        distance: 30,
        azimuth: 45,
        type: 'jump',
        note: 'A',
        unsurveyedLines: [],
        lineMarkers: [],
      },
      {
        id: 202,
        distance: 8.125,
        azimuth: 359.5,
        type: 'permanent',
        note: 'B',
        unsurveyedLines: [],
        lineMarkers: [
          {
            id: 301,
            position: 0.4,
            direction: 'towardsTo',
            color: 'blue',
            note: 'Exit',
          },
        ],
      },
    ],
  }
}

// The draft's rows by their notes, with a * on a shot flagged for review, so drafts compare without their keys.
export function outline(draft: Draft) {
  return {
    stations: draft.stations.map((station) => station.note),
    shots: draft.shots.map((shot) =>
      shot.review ? `${shot.note}*` : shot.note,
    ),
  }
}
