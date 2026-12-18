import { describe, expect, it } from 'vitest'
import type { UnitSystem } from '../../projects/api'
import type { PlacingGuide } from '../map/placingSteps'
import { placingGuideText } from './placingGuideText'

const at = { x: 0, y: 0 }

function choosing(offsetDistance: number): PlacingGuide {
  return { step: 'start', shot: 0, nearest: at, pointer: at, offsetDistance }
}

function aiming(direction: number | null): PlacingGuide {
  return {
    step: 'aim',
    shot: 0,
    start: at,
    aim: direction === null ? null : { pointer: at, end: at, direction },
  }
}

describe('placingGuideText', () => {
  it.each<[string, PlacingGuide, UnitSystem, string]>([
    [
      'the distance in metres, to two decimals',
      choosing(3.14159),
      'metric',
      '3.14 m',
    ],
    [
      'the distance in feet, to one decimal',
      choosing(10.25),
      'imperial',
      '10.3 ft',
    ],
    ['no distance on the surveyed line', choosing(0), 'metric', '0 m'],
    ['the direction in whole degrees', aiming(44.6), 'metric', '45°'],
    ['north for a direction just below 360', aiming(359.7), 'metric', '0°'],
    ['nothing with the pointer on the start', aiming(null), 'metric', ''],
  ])('says %s', (_, guide, unitSystem, expected) => {
    expect(placingGuideText(guide, unitSystem)).toBe(expected)
  })
})
