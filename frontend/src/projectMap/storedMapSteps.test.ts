import { describe, expect, it } from 'vitest'
import type { ProjectMap } from './api'
import { drawnMap, writeSameItem } from './storedMapSteps'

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

describe('writeSameItem', () => {
  it.each([
    ['share a station', { stationIds: [1, 2] }, { stationIds: [2, 3] }, true],
    ['share no station', { stationIds: [1, 2] }, { stationIds: [3] }, false],
    ['share a shot', { shotIds: [1] }, { shotIds: [1] }, true],
    [
      'write to a station and a shot with one id',
      { stationIds: [1] },
      { shotIds: [1] },
      false,
    ],
    ['write to none', {}, {}, false],
  ])('for changes that %s', (_, one, other, expected) => {
    expect(writeSameItem(one, other)).toBe(expected)
  })
})
