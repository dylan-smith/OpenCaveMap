import { describe, expect, it } from 'vitest'
import type { MapGrab } from '../segments/map/mapPress'
import { itemsByPlace, regrabbed } from './itemsByPlace'

const at = { x: 0, y: 0 }
const placement = {
  position: 0.5,
  offsetDistance: 0,
  offsetDirection: 0,
  direction: 45,
}

// A line marker and an unsurveyed line, with these keys, on and off a shot.
const items = (lineMarker: string, unsurveyedLine: string, shot: number) => ({
  lineMarkers: [
    { key: lineMarker, ...at, start: { shot, position: 0.5, order: 0 } },
  ],
  unsurveyedLines: [
    {
      key: unsurveyedLine,
      start: at,
      end: at,
      from: { line: { ...placement, shot }, order: 0 },
    },
  ],
})

describe('itemsByPlace', () => {
  it('gives every segment’s items by their shots’ places among every segment’s', () => {
    const [first, second] = [items('a', 'u', 1), items('b', 'v', 0)]
    const moved = items('b', 'v', 3)

    expect(itemsByPlace([first, second], [0, 3])).toEqual({
      lineMarkers: [...first.lineMarkers, ...moved.lineMarkers],
      unsurveyedLines: [...first.unsurveyedLines, ...moved.unsurveyedLines],
    })
  })
})

describe('regrabbed', () => {
  const grab = (end: 'start' | 'far', shot: number): MapGrab => ({
    kind: 'unsurveyedLine',
    unsurveyedLine: 'u',
    from: { line: { ...placement, shot }, order: 0 },
    end,
    offset: at,
  })

  it.each([
    ['a far end off its shot where that is now', 'far', 'u', 4],
    ['a start where the drag took it from', 'start', 'u', 1],
    ['a far end as it was once its line has gone', 'far', 'gone', 1],
  ] as const)('gives %s', (_, end, drawn, shot) => {
    expect(
      regrabbed(grab(end, 1), items('a', drawn, 4).unsurveyedLines),
    ).toEqual(grab(end, shot))
  })
})
