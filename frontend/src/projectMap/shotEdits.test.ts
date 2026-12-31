import { describe, expect, it } from 'vitest'
import { projectMap } from './fixtures'
import { newShotLineMarker, openShot, shotTypeChange } from './shotEdits'

const [segment] = projectMap().groups[0].segments
const at = { x: 40, y: 60 }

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

describe('newShotLineMarker', () => {
  it('is of its type where the shot was clicked, with the id given', () => {
    const shot = openShot(popupOn({ shot: 1 }), 'metric')!

    expect(newShotLineMarker(shot, 'cookie', 'new-1')).toEqual({
      id: 'new-1',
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
      7,
      { shotId: 1001, anchorId: 102 },
      'permanent',
    )

    const map = change.shown(projectMap())
    expect(map.groups[0].segments[0].shots[1].type).toBe('permanent')
    expect(change.anchorId).toBe(102)
  })
})
