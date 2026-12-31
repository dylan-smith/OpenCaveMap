import { describe, expect, it } from 'vitest'
import { lineMarkerPanel } from '../segments/entry/lineMarkerPanelState'
import { projectMap } from './fixtures'
import { openItem } from './openItem'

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

describe('openItem', () => {
  // The arrow is stored with no note.
  it.each([
    ['nothing typed', null, '', null],
    ['a note typed', 'Exit', 'Exit', { note: 'Exit' }],
    ['a note typed and cleared again', '', '', null],
  ])(
    'gives the line marker’s panel and what closing it saves, with %s',
    (_, typedNote, note, noteChange) => {
      expect(
        openItem(onArrow, typedNote, 'metric', 'lineMarkers', lineMarkerPanel),
      ).toMatchObject({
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
    expect(
      openItem(popup, null, unitSystem, 'lineMarkers', lineMarkerPanel),
    ).toBeNull()
  })
})
