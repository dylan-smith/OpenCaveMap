import { describe, expect, it } from 'vitest'
import { projectMap } from './fixtures'
import { findItem } from './shotItems'

// Segment 1 has unsurveyed line 401 on its first shot, and arrow 301 on its second.
const [segment] = projectMap().groups[0].segments
const [first, second] = segment.shots

describe('findItem', () => {
  it.each([
    [
      'a line marker',
      'lineMarkers' as const,
      'line-marker-301',
      { item: { ...second.lineMarkers[0], shotId: 1001 }, shot: 1 },
    ],
    [
      'an unsurveyed line',
      'unsurveyedLines' as const,
      'unsurveyed-line-401',
      { item: { ...first.unsurveyedLines[0], shotId: 1000 }, shot: 0 },
    ],
    [
      'nothing for a key of the other list',
      'unsurveyedLines' as const,
      'line-marker-301',
      null,
    ],
    [
      'nothing for an item the segment hasn’t got',
      'lineMarkers' as const,
      'line-marker-999',
      null,
    ],
  ])('finds %s, with its shot', (_, list, key, expected) => {
    expect(findItem(segment, list, key)).toEqual(expected)
  })
})
