import { describe, expect, it, vi } from 'vitest'
import { projectMap } from './fixtures'
import {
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
      shot: 1,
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
        segment,
        found: { item: lineMarker, shot: 1 },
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

describe('newShotLineMarker', () => {
  it('is of its type where the shot was clicked, with the id given', () => {
    const shot = openShot(popupOn({ shot: 1 }), 'metric')!

    expect(newShotLineMarker(shot, 'cookie', -1)).toEqual({
      id: -1,
      shotId: 1001,
      position: 0.25,
      type: 'cookie',
      direction: null,
      color: 'red',
      note: '',
    })
  })
})

describe('shotTypeChange', () => {
  it('shows the type, keeping the shot’s first station in place', () => {
    const change = shotTypeChange(
      { shotId: 1001, anchorId: 102 },
      'permanent',
      vi.fn(),
    )

    const map = change.shown(projectMap())
    expect(map.groups[0].segments[0].shots[1].type).toBe('permanent')
    expect(change.anchorId).toBe(102)
  })
})
