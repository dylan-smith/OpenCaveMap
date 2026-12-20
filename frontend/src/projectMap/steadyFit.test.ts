import { describe, expect, it } from 'vitest'
import { steadyFit } from './steadyFit'

// A 100 by 100 box with no margin, in which positions 0 to 10 apart east-west fill the width.
const box = { width: 100, height: 100, margin: 0 }

function drawn(...positions: [number, number][]) {
  return { positions: positions.map(([x, y]) => ({ x, y })), lines: [] }
}

describe('steadyFit', () => {
  it.each([
    {
      case: 'fitted alone when nothing has moved since',
      drawing: drawn([0, 0], [10, 0]),
      kept: drawn([0, 0], [10, 0]),
      expected: {
        points: [
          [0, 50],
          [100, 50],
        ],
        stale: false,
      },
    },
    {
      case: 'a station that stayed put drawn where it was, as another moves within what was kept',
      drawing: drawn([0, 0], [2, 0]),
      kept: drawn([0, 0], [10, 0]),
      expected: {
        points: [
          [0, 50],
          [20, 50],
        ],
        stale: true,
      },
    },
    {
      case: 'fitted to what was kept and what is drawn now, where a station moves past what was kept',
      drawing: drawn([0, 0], [20, 0]),
      kept: drawn([0, 0], [10, 0]),
      expected: {
        points: [
          [0, 50],
          [100, 50],
        ],
        stale: false,
      },
    },
  ])('fits $case', ({ drawing, kept, expected }) => {
    const { points, stale } = steadyFit(drawing, kept, box)
    expect({ points: points.map(({ x, y }) => [x, y]), stale }).toEqual(
      expected,
    )
  })
})
