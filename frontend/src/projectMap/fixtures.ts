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
  return { groups: [groupOf(first), groupOf(third)] }
}
