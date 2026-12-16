import { describe, expect, it } from 'vitest'
import { shotFraction } from './shotFraction'

// A shot drawn east 100 from (100, 100), and one of no length there.
const from = { x: 100, y: 100 }
const to = { x: 200, y: 100 }

describe('shotFraction', () => {
  it.each([
    ['on the shot, a quarter along', { x: 125, y: 100 }, from, to, 0.25],
    ['beside the shot, most of the way', { x: 190, y: 106 }, from, to, 0.9],
    ['on the station it runs from', { x: 100, y: 100 }, from, to, 0],
    ['on the station it runs to', { x: 200, y: 100 }, from, to, 1],
    ['beyond the station it runs from', { x: 90, y: 103 }, from, to, 0],
    ['beyond the station it runs to', { x: 207, y: 98 }, from, to, 1],
    ['near a shot of no length', { x: 104, y: 97 }, from, from, 0],
  ])('gives the fraction for a pointer %s', (_, pointer, a, b, expected) => {
    expect(shotFraction(pointer, a, b)).toBeCloseTo(expected)
  })
})
