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
  it.each([
    { case: 'at the same depth', from: 10, to: 10, asks: false },
    { case: 'exactly 1 m apart', from: 10, to: 11, asks: false },
    {
      case: 'exactly 1 m apart in decimals that binary can’t hold',
      from: 10.1,
      to: 11.1,
      asks: false,
    },
    { case: 'just over 1 m apart', from: 10, to: 11.000001, asks: true },
    {
      case: 'more than 1 m apart, the second shallower',
      from: 12.4,
      to: 11,
      asks: true,
    },
  ])('asks $asks for stations $case', ({ from, to, asks }) => {
    expect(asksAboutDepths(connection(from, to))).toBe(asks)
  })

  it.each<{
    case: string
    from: number
    to: number
    unitSystem: UnitSystem
    expected: string
  }>([
    {
      case: 'just over 1 m, in metres',
      from: 10,
      to: 11.000001,
      unitSystem: 'metric',
      expected: "These stations' depths differ by 1 m.",
    },
    {
      case: 'with the second station shallower',
      from: 12.4,
      to: 11,
      unitSystem: 'metric',
      expected: "These stations' depths differ by 1.4 m.",
    },
    {
      case: 'rounded to two decimals in metres',
      from: 10,
      to: 11.23456,
      unitSystem: 'metric',
      expected: "These stations' depths differ by 1.23 m.",
    },
    {
      case: 'just over 1 m, in feet',
      from: 10,
      to: 11.000001,
      unitSystem: 'imperial',
      expected: "These stations' depths differ by 3.3 ft.",
    },
    {
      case: 'whole feet',
      from: 3.048,
      to: 6.096,
      unitSystem: 'imperial',
      expected: "These stations' depths differ by 10 ft.",
    },
  ])('words a difference $case', ({ from, to, unitSystem, expected }) => {
    expect(depthDifferenceText(connection(from, to), unitSystem)).toBe(expected)
  })
})
