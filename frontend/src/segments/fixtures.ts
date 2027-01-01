import {
  act,
  screen,
  waitForElementToBeRemoved,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, onTestFinished, vi } from 'vitest'
import { jsonResponse, mockFetch } from '../test/mockFetch'
import { renderAt } from '../test/renderAt'

export const project = { id: 7, name: 'Crystal Cave', unitSystem: 'metric' }

export const savedSegments = [
  {
    id: 12,
    number: 3,
    name: 'Side passage',
    surveyDate: '2026-11-21',
    stationCount: 4,
    // Unrounded, as the API sends it.
    totalLength: 15.504,
    unitSystem: 'metric',
    // The first station is in open water, and the last is an end of line.
    readings: {
      stations: [
        { depth: 3, openWater: true, stationType: 'none' },
        { depth: 9, openWater: false, stationType: 'none' },
        { depth: 7, openWater: false, stationType: 'none' },
        { depth: 8, openWater: false, stationType: 'endOfLine' },
      ],
      shots: [
        { distance: 10, azimuth: 45, type: 'permanent' },
        { distance: 4, azimuth: 359.5, type: 'permanent' },
        { distance: 1.504, azimuth: 120, type: 'permanent' },
      ],
    },
  },
  {
    id: 10,
    number: 1,
    name: null,
    surveyDate: '2026-03-02',
    stationCount: 2,
    totalLength: 30,
    unitSystem: 'metric',
    readings: {
      stations: [
        { depth: 0, openWater: false, stationType: 'none' },
        { depth: 5, openWater: false, stationType: 'none' },
      ],
      shots: [{ distance: 30, azimuth: 180, type: 'permanent' }],
    },
  },
]

// What the API returns for the blank new segment: its number, no survey date, the project's unit system, two
// stations and a shot.
export function blankSegment(unitSystem = 'metric') {
  return {
    id: null,
    number: 4,
    surveyDate: null,
    name: null,
    note: null,
    unitSystem,
    stations: [
      {
        id: null,
        depth: null,
        note: null,
        openWater: false,
        stationType: 'none',
        connections: [],
      },
      {
        id: null,
        depth: null,
        note: null,
        openWater: false,
        stationType: 'none',
        connections: [],
      },
    ],
    shots: [
      {
        id: null,
        distance: null,
        azimuth: null,
        type: 'permanent',
        note: null,
        unsurveyedLines: [],
        lineMarkers: [],
      },
    ],
  }
}

// What the API returns for saved segment 12, number 3 in the list: three stations and two shots. Two readings have
// more decimals than are shown.
export function savedSegment(unitSystem = 'metric') {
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
        note: 'Line arrow',
        openWater: false,
        stationType: 'none',
        connections: [],
      },
      {
        id: 102,
        depth: 12.345,
        note: null,
        openWater: false,
        stationType: 'none',
        connections: [],
      },
      {
        id: 103,
        depth: 7,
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
        lineMarkers: [],
      },
      {
        id: 202,
        distance: 8.125,
        azimuth: 359.5,
        type: 'jump',
        note: 'Restriction',
        unsurveyedLines: [],
        lineMarkers: [],
      },
    ],
  }
}

// Saved segment 3, with station 3.1 in open water.
export function segmentInOpenWater() {
  const segment = savedSegment()
  return {
    ...segment,
    stations: segment.stations.map((station, index) => ({
      ...station,
      openWater: index === 1,
    })),
  }
}

// Saved segment 3, with shot 3.2 holding a white arrow halfway along it, pointing towards station 3.2.
export function segmentWithArrow() {
  const segment = savedSegment()
  return {
    ...segment,
    shots: [
      segment.shots[0],
      {
        ...segment.shots[1],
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
        ],
      },
    ],
  }
}

// Saved segment 3, with an unsurveyed line leaving shot 3.1 as a T halfway along it, heading north.
export function segmentWithUnsurveyedLine() {
  const segment = savedSegment()
  return {
    ...segment,
    shots: [
      {
        ...segment.shots[0],
        unsurveyedLines: [
          {
            id: 401,
            position: 0.5,
            offsetDistance: 0,
            offsetDirection: 90,
            direction: 0,
            note: 'Red line',
          },
        ],
      },
      segment.shots[1],
    ],
  }
}

// Saved segment 3, with an unsurveyed line off shot 3.2: 3 m east of its middle, heading north-east, with the note
// "Red line".
export function segmentWithLineOffShot() {
  const segment = savedSegment()
  return {
    ...segment,
    shots: [
      segment.shots[0],
      {
        ...segment.shots[1],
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
  }
}

// A fake segments API for project 7. A POST, PUT or DELETE gets the handler's response, by default a saved segment
// or, for a DELETE, no content. A PUT to the project itself goes to onUpdateProject.
export function mockApi({
  segments = savedSegments,
  blank = blankSegment(),
  saved = savedSegment(),
  onCreate = () => Promise.resolve(jsonResponse({}, 201)),
  onReplace = () => Promise.resolve(jsonResponse(savedSegment())),
  onDelete = () => Promise.resolve(new Response(null, { status: 204 })),
  onUpdateProject = (body) => Promise.resolve(jsonResponse({ id: 7, ...body })),
}: {
  segments?: unknown[]
  blank?: unknown
  saved?: unknown
  onCreate?: (body: unknown) => Promise<Response>
  onReplace?: (body: unknown, url: string) => Promise<Response>
  onDelete?: (url: string) => Promise<Response>
  onUpdateProject?: (body: Record<string, unknown>) => Promise<Response>
} = {}) {
  return mockFetch((url, init) => {
    if (init?.method === 'DELETE') {
      return onDelete(url)
    }
    // The API client always sends JSON text.
    if (init?.method === 'POST') {
      return onCreate(JSON.parse(init.body as string))
    }
    if (init?.method === 'PUT' && url.endsWith('/api/projects/7')) {
      return onUpdateProject(
        JSON.parse(init.body as string) as Record<string, unknown>,
      )
    }
    if (init?.method === 'PUT') {
      return onReplace(JSON.parse(init.body as string), url)
    }
    if (url.endsWith('/api/projects/7/segments/new')) {
      return Promise.resolve(jsonResponse(blank))
    }
    if (url.endsWith('/api/projects/7/segments/12')) {
      return Promise.resolve(jsonResponse(saved))
    }
    if (url.endsWith('/api/projects/7/segments')) {
      return Promise.resolve(jsonResponse(segments))
    }
    if (url.endsWith('/api/projects/7')) {
      return Promise.resolve(jsonResponse(project))
    }
    return Promise.resolve(new Response(null, { status: 404 }))
  })
}

// The API's validation problem response, with each message keyed by the path of the field it belongs to.
export function rejected(
  errors: Record<string, string[]> = {
    'stations[1].depth': ['Depth is required.'],
  },
): Promise<Response> {
  return Promise.resolve(
    jsonResponse(
      {
        title: 'One or more validation errors occurred.',
        status: 400,
        errors,
      },
      400,
    ),
  )
}

// A rejection covering the segment's note, the second station's depth, the second shot's distance and azimuth, and a
// message that isn't tied to one field.
export const rejectedSegment = {
  note: ['Note must be 2000 characters or fewer.'],
  'stations[1].depth': ['Depth is required.'],
  'shots[1].distance': ['Distance must be more than zero.'],
  'shots[1].azimuth': ['Azimuth must be from 0 to 360.'],
  stations: ['A segment needs at least two stations.'],
}

// Whether the browser would show its own leave prompt on closing or reloading the tab.
export function wouldPrompt() {
  const event = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

// jsdom reports no screen width, so every screen reads as narrow and the entry screen stays in edit mode. This turns on
// a screen 1280px wide, as Playwright's window is, for the rest of the test: wide enough for map mode. resize changes
// the width, as narrowing or widening the window would. The system asks for reduced motion, so the segment map's zoom
// steps are at once, unless reducedMotion is false.
export function wideScreen({ reducedMotion = true } = {}) {
  let width = 1280
  const listeners = new Set<() => void>()
  vi.stubGlobal('matchMedia', (query: string) => ({
    media: query,
    get matches() {
      if (query.includes('prefers-reduced-motion: reduce')) {
        return reducedMotion
      }
      const maxWidth = /max-width:\s*([\d.]+)px/.exec(query)
      if (maxWidth !== null) {
        return width <= Number(maxWidth[1])
      }
      const minWidth = /min-width:\s*([\d.]+)px/.exec(query)
      return minWidth !== null && width >= Number(minWidth[1])
    },
    addEventListener: (_: string, listener: () => void) =>
      listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) =>
      listeners.delete(listener),
  }))
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  return {
    resize(to: number) {
      width = to
      act(() => listeners.forEach((listener) => listener()))
    },
  }
}

export async function openNewSegment() {
  renderAt('/projects/7/segments/new')
  return screen.findByRole('heading', { name: 'Segment 4' })
}

// Saved segment 3 has stations 3.0 to 3.2, joined by shots 3.1 and 3.2.
export async function openSavedSegment() {
  renderAt('/projects/7/segments/12')
  return screen.findByRole('heading', { name: 'Segment 3' })
}

// Map mode is told apart by what it shows: the dense list of readings, and no form.
export function inMapMode() {
  return (
    screen.queryByRole('table', { name: 'Readings' }) !== null &&
    screen.queryByLabelText('Name') === null
  )
}

export function inEditMode() {
  return (
    screen.queryByRole('table', { name: 'Readings' }) === null &&
    screen.queryByLabelText('Name') !== null
  )
}

// The small segment map in edit mode, which switches to map mode, and the dense list in map mode, which switches back.
export const smallMap = () =>
  screen.getByRole('button', { name: 'Enlarge segment map' })

export const denseList = () =>
  screen.getByRole('group', { name: 'Edit readings' })

// Checks what each line of the dense list says: the label a screen reader hears for it, then its depth or distance,
// azimuth and note, under the columns' headings, which only a screen reader reads. On the screen, the label is a mark
// for its kind and the number alone, and a note is an icon.
export function expectDenseLines(expected: string[][]) {
  const table = within(screen.getByRole('table', { name: 'Readings' }))
  expect(
    table.getAllByRole('columnheader').map((heading) => heading.textContent),
  ).toEqual(['Station or shot', 'Depth or distance', 'Azimuth', 'Info'])
  const rows = table.getAllByRole('row').slice(1)
  expect(rows).toHaveLength(expected.length)
  rows.forEach((row, index) => {
    const [label, ...cells] = expected[index]
    const header = within(row).getByRole('rowheader')
    expect(header).toHaveAccessibleName(label)
    expect(
      within(header).getByText(label.replace(/^(Station|Shot) /, '')),
    ).toBeInTheDocument()
    expect(
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(cells)
  })
}

// Opens a row's menu with its ellipsis button, named for the row, and chooses one of its items.
export async function chooseRowAction(row: string, item: string) {
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: `${row} actions` }))
  await user.click(screen.getByRole('menuitem', { name: item }))
}

// Inserting or removing a station asks first. Each of these chooses the item from the row's menu and confirms in the
// dialog, then waits for the dialog to go, since the screen behind it is hidden from the queries until it has.
export async function insertStationAfter(station: string) {
  await chooseRowAction(station, 'Insert station')
  await confirmStationChange('Insert station')
}

export async function removeStation(station: string) {
  await chooseRowAction(station, 'Remove station')
  await confirmStationChange('Remove station')
}

async function confirmStationChange(button: string) {
  const user = userEvent.setup()
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: button }),
  )
  await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))
}
