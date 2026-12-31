import { describe, expect, it, vi } from 'vitest'
import type { LineMarker } from '../segments/api'
import type { ProjectMap } from './api'
import { projectMap } from './fixtures'
import {
  lineMarkerAddition,
  lineMarkerRemoval,
  lineMarkerReplacement,
  newShotLineMarker,
  openLineMarker,
  openShot,
  shotTypeChange,
} from './shotEdits'

const [segment] = projectMap().groups[0].segments
const at = { x: 40, y: 60 }
const [arrow] = segment.shots[1].lineMarkers
const lineMarker = { ...arrow, shotId: 1001 }

// A menu or panel open on something of segment 1, a quarter along its shot.
const popupOn = (target: { shot: number } | { lineMarker: string }) => ({
  segment,
  target,
  at,
  fraction: 0.25,
})
const onArrow = popupOn({ lineMarker: 'line-marker-301' })

describe('openShot', () => {
  it('gives the shot’s menu, its id, and the station it runs from', () => {
    expect(openShot(popupOn({ shot: 1 }), 'metric')).toMatchObject({
      menu: { label: 'Shot 1.2', at, fraction: 0.25 },
      shotId: 1001,
      anchorId: 102,
    })
  })

  it.each([
    ['nothing is open', null, 'metric' as const],
    ['a line marker’s panel is open', onArrow, 'metric' as const],
    ['the map is loading', popupOn({ shot: 1 }), null],
  ])('is nothing when %s', (_, popup, unitSystem) => {
    expect(openShot(popup, unitSystem)).toBeNull()
  })
})

describe('openLineMarker', () => {
  // The arrow is stored with no note.
  it.each([
    ['nothing typed', null, '', null],
    ['a note typed', 'Exit', 'Exit', { note: 'Exit' }],
    ['a note typed and cleared again', '', '', null],
  ])(
    'gives the line marker’s panel and what closing it saves, with %s',
    (_, typedNote, note, noteChange) => {
      expect(openLineMarker(onArrow, typedNote, 'metric')).toMatchObject({
        panel: { heading: 'Arrow on Shot 1.2', note, at },
        lineMarker,
        anchorId: 102,
        noteChange,
      })
    },
  )

  it.each([
    ['nothing is open', null, 'metric' as const],
    ['a shot’s menu is open', popupOn({ shot: 1 }), 'metric' as const],
    ['the map is loading', onArrow, null],
  ])('is nothing when %s', (_, popup, unitSystem) => {
    expect(openLineMarker(popup, null, unitSystem)).toBeNull()
  })
})

describe('the changes to a shot and its line markers', () => {
  const open = { lineMarker, anchorId: 102 }
  const added = newShotLineMarker(
    openShot(popupOn({ shot: 1 }), 'metric')!,
    'cookie',
    -1,
  )
  const cookie: LineMarker = {
    id: 302,
    position: 0.25,
    type: 'cookie',
    direction: null,
    color: 'red',
    note: '',
  }
  // The API has given the line marker added the id 302.
  const saves = {
    idOf: (id: number) => (id === -1 ? 302 : id),
    added: vi.fn(),
    changed: vi.fn(),
    removed: vi.fn(),
  }
  const shot = (map: ProjectMap) => {
    const { type, lineMarkers } = map.groups[0].segments[0].shots[1]
    return { type, lineMarkers }
  }

  it.each([
    [
      'a shot type',
      shotTypeChange({ shotId: 1001, anchorId: 102 }, 'permanent', vi.fn()),
      { type: 'permanent', lineMarkers: [arrow] },
    ],
    [
      'a line marker added, by the id it is stored with',
      lineMarkerAddition({ ...open, lineMarker: added }, saves, vi.fn()),
      { type: 'jump', lineMarkers: [arrow, cookie] },
    ],
    [
      'a line marker changed',
      lineMarkerReplacement(open, { color: 'blue' }, saves),
      { type: 'jump', lineMarkers: [{ ...arrow, color: 'blue' }] },
    ],
    [
      'a line marker removed',
      lineMarkerRemoval(open, saves),
      { type: 'jump', lineMarkers: [] },
    ],
  ])(
    'show %s, keeping the shot’s first station in place',
    (_, change, expected) => {
      expect(shot(change.shown(projectMap()))).toEqual(expected)
      expect(change.anchorId).toBe(102)
    },
  )
})
