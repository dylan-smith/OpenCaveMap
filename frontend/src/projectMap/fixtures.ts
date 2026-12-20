import { screen, waitFor } from '@testing-library/react'
import { expect, vi } from 'vitest'
import { mockFetch } from '../test/mockFetch'
import { renderAt } from '../test/renderAt'
import type {
  ProjectMapGroup,
  ProjectMapSegment,
  ProjectMapStation,
} from './api'

// A station of the project map at a position in its group, in metres east and north, with no marks.
export function mapStation(
  id: number,
  east: number,
  north: number,
): ProjectMapStation {
  return { id, depth: 10, openWater: false, stationType: 'none', east, north }
}

// A segment of the project map through the stations given, joined by permanent shots with nothing on them.
export function mapSegment(
  id: number,
  number: number,
  stations: ProjectMapStation[],
): ProjectMapSegment {
  return {
    id,
    number,
    name: null,
    stations,
    shots: stations.slice(1).map((_, index) => ({
      id: id * 100 + index,
      distance: 10,
      azimuth: 90,
      type: 'permanent',
      lineMarkers: [],
      unsurveyedLines: [],
    })),
  }
}

// A group of one segment.
export function groupOf(segment: ProjectMapSegment): ProjectMapGroup {
  return { segments: [segment] }
}

// What the API returns for project 7's project map: segment 1, three stations heading east then north, with an open
// water station, a T, a jump shot, an arrow and an unsurveyed line; and segment 3, two stations heading south ending
// at an end of line.
export function projectMap() {
  const first = mapSegment(10, 1, [
    { ...mapStation(101, 0, 0), openWater: true },
    { ...mapStation(102, 20, 0), stationType: 't' },
    mapStation(103, 20, 15),
  ])
  first.shots[1] = {
    ...first.shots[1],
    type: 'jump',
    lineMarkers: [
      {
        id: 301,
        position: 0.5,
        type: 'arrow',
        direction: 'towardsTo',
        color: 'white',
        note: null,
      },
    ],
  }
  first.shots[0] = {
    ...first.shots[0],
    unsurveyedLines: [
      {
        id: 401,
        position: 0.5,
        offsetDistance: 0,
        offsetDirection: 90,
        direction: 0,
      },
    ],
  }
  const third = mapSegment(12, 3, [
    mapStation(121, 0, 0),
    { ...mapStation(122, 0, -12), stationType: 'endOfLine' },
  ])
  return { groups: [groupOf(first), groupOf(third)], connections: [] }
}

// Project 7's project map before and after segment 3 is connected: segment 1, three stations heading east then north,
// and segment 2, which starts at segment 1's second station, so the two are one group with station 1.1 and station 2.0
// at one point; and segment 3, two stations heading south, apart. connected is the map once station 3.0 is connected to
// station 1.2, which places segment 3 starting there.
export function connectedProjectMap() {
  const first = mapSegment(10, 1, [
    mapStation(101, 0, 0),
    mapStation(102, 20, 0),
    mapStation(103, 20, 15),
  ])
  const second = mapSegment(11, 2, [
    mapStation(111, 20, 0),
    mapStation(112, 30, -10),
  ])
  const third = (east: number, north: number) =>
    mapSegment(12, 3, [
      mapStation(121, east, north),
      mapStation(122, east, north - 12),
    ])
  const connection = { id: 501, stationId: 102, otherStationId: 111 }
  return {
    apart: {
      groups: [{ segments: [first, second] }, groupOf(third(0, 0))],
      connections: [connection],
    },
    connected: {
      groups: [{ segments: [first, second, third(20, 15)] }],
      connections: [
        connection,
        { id: 502, stationId: 103, otherStationId: 121 },
      ],
    },
  }
}

// Opens project 7's project map with the API answering each request with what handler gives it.
export async function openProjectMap(
  handler: (url: string, init?: RequestInit) => Promise<Response>,
) {
  const fetch = mockFetch(handler)
  const view = renderAt('/projects/7/map')
  await waitFor(() => {
    expect(screen.queryByRole('progressbar')).toBeNull()
  })
  return { ...view, fetch }
}

// The drawing, shown at its own size at the page's corner, as the test environment lays nothing out.
export function drawing() {
  const element = screen.getByRole('img', { name: 'Project map' })
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(
    DOMRect.fromRect({ x: 0, y: 0, width: 400, height: 300 }),
  )
  return element
}
