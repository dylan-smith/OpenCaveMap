import { describe, expect, it } from 'vitest'
import type { LineMarker } from '../segments/api'
import { projectMap } from './fixtures'
import { itemSaves } from './itemSaves'

const map = projectMap()
const [segment] = map.groups[0].segments
const [arrow] = segment.shots[1].lineMarkers
const found = { item: { ...arrow, shotId: 1001 }, shot: 1 }
const cookie: LineMarker = {
  id: -1,
  position: 0.25,
  type: 'cookie',
  direction: null,
  color: 'red',
  note: '',
}

// The saves of the line markers of an API that stores everything, and gives a new one the id 302. The order they are
// sent in is in lineMarkerSaves.test.
const saves = itemSaves({
  list: 'lineMarkers',
  create: (item) => Promise.resolve({ ...item, id: 302 }),
  replace: () => Promise.resolve(),
  remove: () => Promise.resolve(),
  name: 'LineMarker',
  failedMessage: 'Unable to save the line marker.',
})

describe('the changes to a shot’s items', () => {
  it.each([
    [
      'one added, by the id it is stored with',
      saves.addition(
        segment,
        { item: { ...cookie, shotId: 1001 }, shot: 1 },
        () => {},
      ),
      [arrow, { ...cookie, id: 302 }],
    ],
    [
      'one changed',
      saves.change(segment, found, { color: 'blue' }),
      [{ ...arrow, color: 'blue' }],
    ],
    ['one removed', saves.removal(segment, found), []],
  ])(
    'show %s, keeping the shot’s first station in place',
    async (_, change, expected) => {
      await change.send(map)

      const shown = change.shown(projectMap())
      expect(shown.groups[0].segments[0].shots[1].lineMarkers).toEqual(expected)
      expect(change.anchorId).toBe(102)
    },
  )
})
