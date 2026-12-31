import { describe, expect, it } from 'vitest'
import { mapSegment, mapStation } from './fixtures'
import { segmentsInOrder, selectedSegment } from './segmentSelection'

const segment = (id: number, number: number) =>
  mapSegment(id, number, [mapStation(id * 10, 0, 0)])
const one = segment(30, 1)
const two = segment(10, 2)
const three = segment(20, 3)

describe('segmentsInOrder', () => {
  it('lists the segments of every group in number order', () => {
    expect(
      segmentsInOrder([{ segments: [one, three] }, { segments: [two] }]),
    ).toEqual([one, two, three])
  })
})

describe('selectedSegment', () => {
  it.each([
    ['the lowest-numbered before one is chosen', [one, two], null, one],
    ['the one chosen', [one, two], two.id, two],
    ['the lowest-numbered once the one chosen has gone', [one, two], 99, one],
    ['none when there are no segments', [], null, null],
  ])('is %s', (_, segments, id, expected) => {
    expect(selectedSegment(segments, id)).toBe(expected)
  })
})
