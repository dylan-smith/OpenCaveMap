import type {
  ProjectMap,
  ProjectMapGroup,
  ProjectMapSegment,
  ProjectMapStation,
} from './api'

// A station of the project map at a position in its group, in metres east and north, with no note, and with no marks
// but those given, which are both its own and its point's combined marks, as they are for a station with no connection.
export function mapStation(
  id: number,
  east: number,
  north: number,
  marks: Partial<ProjectMapStation['combinedMarks']> = {},
): ProjectMapStation {
  const combinedMarks = {
    openWater: false,
    stationType: 'none' as const,
    ...marks,
  }
  return {
    id,
    depth: 10,
    depthReading: 10,
    note: null,
    ...combinedMarks,
    combinedMarks,
    east,
    north,
  }
}

// A segment of the project map through the stations given, joined by permanent shots with nothing on them, with no
// survey date, name or note.
export function mapSegment(
  id: number,
  number: number,
  stations: ProjectMapStation[],
): ProjectMapSegment {
  return {
    id,
    number,
    surveyDate: null,
    name: null,
    note: null,
    stations,
    shots: stations.slice(1).map((_, index) => ({
      id: id * 100 + index,
      distance: 10,
      distanceReading: 10,
      azimuth: 90,
      type: 'permanent',
      note: null,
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
export function projectMap(): ProjectMap {
  const first = mapSegment(10, 1, [
    mapStation(101, 0, 0, { openWater: true }),
    mapStation(102, 20, 0, { stationType: 't' }),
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
        note: null,
      },
    ],
  }
  const third = mapSegment(12, 3, [
    mapStation(121, 0, 0),
    mapStation(122, 0, -12, { stationType: 'endOfLine' }),
  ])
  return {
    unitSystem: 'metric',
    groups: [groupOf(first), groupOf(third)],
    connections: [],
  }
}

// Project 7's project map before and after segment 3 is connected: segment 1, three stations heading east then north,
// and segment 2, which starts at segment 1's second station, so the two are one group with station 1.1 and station 2.0
// at one spot; and segment 3, two stations heading south, apart. connected is the map once station 3.0 is connected to
// station 1.2, which places segment 3 starting there.
export function connectedProjectMap(): {
  apart: ProjectMap
  connected: ProjectMap
} {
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
      unitSystem: 'metric',
      groups: [{ segments: [first, second] }, groupOf(third(0, 0))],
      connections: [connection],
    },
    connected: {
      unitSystem: 'metric',
      groups: [{ segments: [first, second, third(20, 15)] }],
      connections: [
        connection,
        { id: 502, stationId: 103, otherStationId: 121 },
      ],
    },
  }
}

// Where connectedProjectMap's stations are drawn before segment 3 is connected, counting every segment's stations in
// turn: 1.0, 1.1, 1.2, 2.1, 3.0 and 3.1, as 2.0 is at 1.1's spot, which is drawn once. Once it is connected 3.0 is at
// 1.2's, and only 3.1's place changes.
export const station11 = 1
export const station12 = 2
export const station21 = 3
export const station30 = 4
