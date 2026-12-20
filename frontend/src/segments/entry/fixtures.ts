import { screen, within } from '@testing-library/react'
import type userEvent from '@testing-library/user-event'
import { expect } from 'vitest'
import type { UnitSystem } from '../../projects/api'
import type { LineMarkerType, Segment } from '../api'
import {
  mockApi,
  openSavedSegment,
  savedSegment,
  wideScreen,
} from '../fixtures'
import { alongShot, mapDrawing } from '../map/fixtures'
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

// For the draft's tests: a saved segment of three stations, the second in open water and connected to station 2.0 and
// the third an end of line, and the two shots between them, the second with an arrow. The notes name the rows, so a
// test can tell them apart without their keys, which come from a counter and differ from test to test.
export function draftSegment(unitSystem: UnitSystem = 'metric'): Segment {
  return {
    id: 12,
    number: 3,
    surveyDate: '2026-11-21',
    name: 'Side passage',
    note: 'Silty',
    unitSystem,
    stations: [
      {
        id: 101,
        depth: 3,
        note: 'S0',
        openWater: false,
        stationType: 'none',
        connections: [],
      },
      {
        id: 102,
        depth: 12.345,
        note: 'S1',
        openWater: true,
        stationType: 'none',
        connections: [{ stationId: 501, segmentNumber: 2, position: 0 }],
      },
      {
        id: 103,
        depth: 7,
        note: 'S2',
        openWater: false,
        stationType: 'endOfLine',
        connections: [],
      },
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
            type: 'arrow',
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

// Saved segment 3 in map mode, with shot 3.1's menu open where it was clicked, a quarter along it, which this returns.
// Each saved segment sent is kept in sent.
export async function openShotMenu(
  user: ReturnType<typeof userEvent.setup>,
  sent: unknown[] = [],
) {
  wideScreen()
  mockApi({
    onReplace: (body) => {
      sent.push(body)
      return Promise.resolve(new Response(JSON.stringify(savedSegment())))
    },
  })
  await openSavedSegment()
  const clicked = alongShot(0, 0.25)
  await user.pointer({
    keys: '[MouseLeft]',
    target: mapDrawing(3),
    coords: clicked,
  })
  return clicked
}

// The menu openShotMenu opens.
export const shotMenu = () => screen.getByRole('menu', { name: 'Shot 3.1' })

// What saving sends after a new line marker of this type is added from openShotMenu's menu and left as it starts: red,
// with no note and no direction, a quarter along shot 3.1.
export function sentWithNewLineMarker(type: LineMarkerType) {
  return [
    {
      shots: [
        {
          id: 201,
          lineMarkers: [
            {
              id: null,
              position: expect.closeTo(0.25) as number,
              type,
              direction: null,
              color: 'red',
              note: '',
            },
          ],
        },
        { id: 202, lineMarkers: [] },
      ],
    },
  ]
}
