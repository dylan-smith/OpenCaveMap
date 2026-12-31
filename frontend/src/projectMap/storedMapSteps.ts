import type { ProjectMap } from './api'
import { anchoredAt } from './groupLayout'
import type { LayoutAnchor } from './groupLayout'
import type { MapChange } from './storedMap'

// A project map as it is stored, as far as the page knows, and what its layout keeps in place (see layOutGroups).
export type StoredMap = { map: ProjectMap; anchor: LayoutAnchor | null }

// The map to draw: the stored one with the changes being saved made to it, in the order they were made.
export function drawnMap(
  stored: ProjectMap,
  saving: Pick<MapChange, 'shown'>[],
): ProjectMap {
  return saving.reduce((map, change) => change.shown(map), stored)
}

// The stored map once a change has been stored, before it is read again.
export function withChangeStored(
  stored: StoredMap,
  change: MapChange,
): StoredMap {
  return { ...stored, map: change.shown(stored.map) }
}

// The stored map once it has been read again, with the station with the id given where it was laid out before.
export function withMapRead(
  stored: StoredMap,
  loaded: ProjectMap,
  anchorId: number,
): StoredMap {
  return {
    map: loaded,
    anchor: anchoredAt(stored.map.groups, stored.anchor, anchorId),
  }
}

// Whether two changes write to the same station, so that one must wait for the other.
export function writesSameStation(
  one: Pick<MapChange, 'stationIds'>,
  other: Pick<MapChange, 'stationIds'>,
) {
  return (one.stationIds ?? []).some((id) => other.stationIds?.includes(id))
}
