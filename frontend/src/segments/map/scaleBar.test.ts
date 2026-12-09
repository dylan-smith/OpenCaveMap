import { describe, expect, it } from 'vitest'
import type { UnitSystem } from '../../projects/api'
import { roundScaleBar } from './scaleBar'

// The bar may be up to 100 of the box's units long.
const maxLength = 100

describe('roundScaleBar', () => {
  it.each<[number, UnitSystem, string, number]>([
    [10, 'metric', '10 m', 100],
    [3, 'metric', '20 m', 60],
    [1.5, 'metric', '50 m', 75],
    [0.04, 'metric', '2000 m', 80],
    [300, 'metric', '0.2 m', 60],
    [2000, 'metric', '0.05 m', 100],
    [4, 'imperial', '20 ft', 80],
    [0.9, 'imperial', '100 ft', 90],
  ])(
    'at %s box units to the unit, in %s, is %s, drawn %s long',
    (scale, unitSystem, text, length) => {
      const bar = roundScaleBar(scale, maxLength, unitSystem)

      expect(bar?.text).toBe(text)
      expect(bar?.length).toBeCloseTo(length, 9)
    },
  )

  it('has no bar when there is no scale, with a single station drawn', () => {
    expect(roundScaleBar(0, maxLength, 'metric')).toBeNull()
  })
})
