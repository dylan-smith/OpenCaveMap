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
      case: 'fitted as they are when nothing has moved since',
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
      case: 'at the kept scale and place, as a station moves within what was kept',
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
      case: 'at the kept scale and place, past the edge, as a station moves beyond what was kept',
      drawing: drawn([0, 0], [20, 5]),
      kept: drawn([0, 0], [10, 0]),
      expected: {
        points: [
          [0, 50],
          [200, 0],
        ],
        stale: true,
      },
    },
    {
      case: 'at the kept place, with no scale, when what was kept was all in one place',
      drawing: drawn([0, 0], [10, 0]),
      kept: drawn([0, 0]),
      expected: {
        points: [
          [50, 50],
          [50, 50],
        ],
        stale: true,
      },
    },
  ])('draws the positions $case', ({ drawing, kept, expected }) => {
    const { points, stale } = steadyFit(drawing, kept, box)
    expect({ points: points.map(({ x, y }) => [x, y]), stale }).toEqual(
      expected,
    )
  })
})
