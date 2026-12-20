import { describe, expect, it } from 'vitest'
import type { UnitSystem } from '../projects/api'
import { asksAboutDepths, depthDifferenceText } from './depthDifference'
import { mapSegment, mapStation } from './fixtures'

// A connection from a station at one depth, in metres, to a station of another segment at another.
function connection(fromDepth: number, toDepth: number) {
  const station = (id: number, depth: number) => ({
    ...mapStation(id, 0, 0),
    depth,
  })
  return {
    from: { segment: mapSegment(10, 1, [station(101, fromDepth)]), station: 0 },
    to: { segment: mapSegment(11, 2, [station(111, toDepth)]), station: 0 },
  }
}

describe('depth difference', () => {
  it.each<{
    case: string
    from: number
    to: number
    unitSystem?: UnitSystem
    expected: string | null
  }>([
    { case: 'the same depth', from: 10, to: 10, expected: null },
    { case: 'exactly 1 m apart', from: 10, to: 11, expected: null },
    {
      case: 'exactly 1 m apart in decimals that binary can’t hold',
      from: 10.1,
      to: 11.1,
      expected: null,
    },
    {
      case: 'just over 1 m apart',
      from: 10,
      to: 11.000001,
      expected: "These stations' depths differ by 1 m.",
    },
    {
      case: 'the second station shallower',
      from: 12.4,
      to: 11,
      expected: "These stations' depths differ by 1.4 m.",
    },
    {
      case: 'apart by a length rounded to two decimals in metres',
      from: 10,
      to: 11.23456,
      expected: "These stations' depths differ by 1.23 m.",
    },
    {
      case: 'exactly 1 m apart in feet',
      from: 10,
      to: 11,
      unitSystem: 'imperial',
      expected: null,
    },
    {
      case: 'just over 1 m apart in feet',
      from: 10,
      to: 11.000001,
      unitSystem: 'imperial',
      expected: "These stations' depths differ by 3.3 ft.",
    },
    {
      case: 'apart by whole feet',
      from: 3.048,
      to: 6.096,
      unitSystem: 'imperial',
      expected: "These stations' depths differ by 10 ft.",
    },
  ])(
    'asks, when $case, $expected',
    ({ from, to, unitSystem = 'metric', expected }) => {
      const chosen = connection(from, to)
      expect(
        asksAboutDepths(chosen)
          ? depthDifferenceText(chosen, unitSystem)
          : null,
      ).toBe(expected)
    },
  )
})
