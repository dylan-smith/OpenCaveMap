import { describe, expect, it } from 'vitest'
import { mapShown, shownMode, startingMode } from './entryMode'

describe('startingMode', () => {
  it.each([
    ['a saved segment on a wide screen', true, true, 'map'],
    ['a new segment on a wide screen', false, true, 'edit'],
    ['a saved segment on a narrow screen', true, false, 'edit'],
    ['a new segment on a narrow screen', false, false, 'edit'],
  ] as const)('opens %s in %s mode', (_, saved, wide, expected) => {
    expect(startingMode(saved, wide)).toBe(expected)
  })
})

describe('shownMode', () => {
  it.each([
    ['map mode on a wide screen', 'map', true, 'map'],
    ['edit mode on a wide screen', 'edit', true, 'edit'],
    ['map mode on a narrow screen', 'map', false, 'edit'],
    ['edit mode on a narrow screen', 'edit', false, 'edit'],
  ] as const)('shows %s as %s mode', (_, mode, wide, expected) => {
    expect(shownMode(mode, wide)).toBe(expected)
  })
})

describe('mapShown', () => {
  it.each([
    ['map mode with the segment loaded', 'map', false, true, true],
    ['map mode while loading', 'map', true, false, false],
    ['map mode after the segment failed to load', 'map', false, false, false],
    ['edit mode with the segment loaded', 'edit', false, true, false],
  ] as const)('%s', (_, mode, loading, loaded, expected) => {
    expect(mapShown(mode, loading, loaded)).toBe(expected)
  })
})
