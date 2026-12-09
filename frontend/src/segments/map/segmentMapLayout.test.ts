import { describe, expect, it } from 'vitest'
import { segmentMapLayout } from './segmentMapLayout'
import type { SegmentReadings } from './stationPositions'

// Two level stations, 10 apart along a line east.
const eastTen: SegmentReadings = {
  depths: [0, 0],
  shots: [{ distance: 10, azimuth: 90 }],
}

describe('segmentMapLayout', () => {
  it('fits the stations close to the edges, with no labels or scale bar, when neither is asked for', () => {
    expect(segmentMapLayout(eastTen, { width: 400, height: 300 })).toEqual({
      points: [
        { x: 15, y: 150 },
        { x: 385, y: 150 },
      ],
      labels: [],
      scaleBar: null,
    })
  })

  it.each([
    ['labels', { labels: { segmentNumber: 3 } }],
    ['a scale bar', { scaleBar: { unitSystem: 'metric' as const } }],
  ])('keeps room for text at the edges with %s', (_, options) => {
    const { points } = segmentMapLayout(eastTen, {
      width: 400,
      height: 300,
      ...options,
    })

    expect(points).toEqual([
      { x: 40, y: 150 },
      { x: 360, y: 150 },
    ])
  })

  it('labels the stations when asked', () => {
    const { labels } = segmentMapLayout(eastTen, {
      width: 400,
      height: 300,
      labels: { segmentNumber: 3 },
    })

    expect(labels.map((label) => label.text)).toEqual(['3.0', '3.1'])
  })

  // 320 across for 10 m is 32 to the metre, so a quarter of the width, 100, holds 3.125 m, and the bar is 2 m.
  it('draws a scale bar of up to a quarter of the width in the bottom left', () => {
    const { scaleBar } = segmentMapLayout(eastTen, {
      width: 400,
      height: 300,
      scaleBar: { unitSystem: 'metric' },
    })

    expect(scaleBar).toEqual({
      text: '2 m',
      x: 10,
      y: 287,
      length: 64,
      thickness: 3,
      textY: 283,
    })
  })

  it('has no scale bar when a single station is drawn', () => {
    const { scaleBar } = segmentMapLayout(
      { depths: [0], shots: [] },
      { width: 400, height: 300, scaleBar: { unitSystem: 'metric' } },
    )

    expect(scaleBar).toBeNull()
  })
})
