import { describe, expect, it } from 'vitest'
import type { ProjectMap } from './api'
import { drawnMap, writesSameStation } from './storedMapSteps'

describe('drawnMap', () => {
  const stored: ProjectMap = {
    unitSystem: 'metric',
    groups: [],
    connections: [],
  }
  // A change that adds a connection with this id, so the map says which were made, in order.
  const adds = (id: number) => ({
    shown: (map: ProjectMap) => ({
      ...map,
      connections: [
        ...map.connections,
        { id, stationId: 1, otherStationId: 2 },
      ],
    }),
  })

  it.each([
    ['the stored one with nothing being saved', [], []],
    ['the stored one with a change being saved', [1], [1]],
    [
      'the stored one with several, in the order they were made',
      [2, 1],
      [2, 1],
    ],
  ])('is %s', (_, saving, expected) => {
    const map = drawnMap(stored, saving.map(adds))
    expect(map.connections.map(({ id }) => id)).toEqual(expected)
  })
})

describe('writesSameStation', () => {
  it.each([
    ['share a station', [1, 2], [2, 3], true],
    ['share none', [1, 2], [3], false],
    ['write to none', undefined, undefined, false],
  ])('for changes that %s', (_, one, other, expected) => {
    expect(writesSameStation({ stationIds: one }, { stationIds: other })).toBe(
      expected,
    )
  })
})
