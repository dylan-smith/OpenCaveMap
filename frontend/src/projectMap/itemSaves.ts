import type { ProjectMap, ProjectMapSegment } from './api'
import { addItem, changeItem, removeItem, renameItems } from './shotChanges'
import type { ItemChanges, ShotItem, ShotList, StoredItem } from './shotItems'
import type { MapChange } from './storedMap'

let lastNewId = 0

// An id for an item the API hasn't stored yet, which none it stores has.
export function newItemId() {
  lastNewId -= 1
  return lastNewId
}

// The requests that save one item of a list on its own, each of which throws when the API refuses it or it fails. name
// is what a failure is tracked by, after what was being done, and failedMessage what is shown of one.
type ItemRequests<L extends ShotList> = {
  list: L
  create: (item: Omit<ShotItem<L>, 'id'>) => Promise<StoredItem<L>>
  replace: (item: ShotItem<L>) => Promise<void>
  remove: (id: number) => Promise<void>
  name: string
  failedMessage: string
}

// Saves the changes to a project's items of one list, its line markers or its unsurveyed lines. An item is saved whole,
// so the changes to one wait for each other: each is made to what the one before it stored, and one that fails leaves
// the next to be made without it. added sends a new item, whose id is one of newItemId's until the API gives it its
// own. A change made before then waits for it, and fails with it. drawn gives a project map, as it is stored or with
// changes made to it, with each item added here under the id it was first drawn with, so that its key stays the same
// once it is stored, and whatever holds it, as a drag or an open panel does, still has it. added, changed and removed
// take an item by either id. Each of added, changed and removed throws when the API refuses it or it fails.
// addition, change and removal give each as a change to the project map (see MapChange), of an item of a segment, on or
// off the shot at a position along it, and keep the station that shot runs from in its place in the drawing.
export function itemSaves<L extends ShotList>({
  list,
  create,
  replace,
  remove,
  name,
  failedMessage,
}: ItemRequests<L>) {
  // The id the API gave each new item, by the one it was added with, and the other way round.
  const givenIds = new Map<number, number>()
  const firstIds = new Map<number, number>()
  // What each item is once the changes to it so far have ended, while any is under way.
  const latest = new Map<number, Promise<ShotItem<L>>>()
  const idOf = (id: number) => givenIds.get(id) ?? id

  function remember(id: number, ended: Promise<ShotItem<L>>) {
    latest.set(idOf(id), ended)
    const forget = () => {
      if (latest.get(idOf(id)) === ended) {
        latest.delete(idOf(id))
      }
    }
    void ended.then(forget, forget)
  }

  function queued(
    item: ShotItem<L>,
    send: (stored: ShotItem<L>) => Promise<ShotItem<L>>,
  ) {
    const before =
      latest.get(idOf(item.id)) ??
      Promise.resolve({ ...item, id: idOf(item.id) })
    const sent = before.then(send)
    remember(
      item.id,
      sent.catch(() => before),
    )
    return sent
  }

  function added({ id: newId, ...item }: ShotItem<L>) {
    const sent = create(item).then((created) => {
      const waiting = latest.get(newId)
      latest.delete(newId)
      givenIds.set(newId, created.id)
      firstIds.set(created.id, newId)
      if (waiting !== undefined) {
        latest.set(created.id, waiting)
      }
      return { ...created, shotId: item.shotId }
    })
    remember(newId, sent)
    return sent
  }

  function changed(item: ShotItem<L>, changes: ItemChanges<L>) {
    return queued(item, async (stored) => {
      const next = { ...stored, ...changes }
      await replace(next)
      return next
    })
  }

  function removed(item: ShotItem<L>) {
    return queued(item, async (stored) => {
      await remove(stored.id)
      return stored
    })
  }

  return {
    list,
    drawn: (map: ProjectMap) =>
      renameItems(map, list, (id) => firstIds.get(id) ?? id),
    added,
    changed,
    removed,
    addition: (
      segment: ProjectMapSegment,
      { item, shot }: { item: ShotItem<L>; shot: number },
    ): MapChange => ({
      send: () => added(item),
      shown: (last) => addItem(last, list, item, idOf(item.id)),
      anchorId: segment.stations[shot].id,
      operation: `create${name}`,
      failedMessage,
    }),
    change: (
      segment: ProjectMapSegment,
      { item, shot }: { item: ShotItem<L>; shot: number },
      changes: ItemChanges<L>,
    ): MapChange => ({
      send: () => changed(item, changes),
      shown: (last) => changeItem(last, list, idOf(item.id), changes),
      anchorId: segment.stations[shot].id,
      operation: `replace${name}`,
      failedMessage,
    }),
    removal: (
      segment: ProjectMapSegment,
      { item, shot }: { item: ShotItem<L>; shot: number },
    ): MapChange => ({
      send: () => removed(item),
      shown: (last) => removeItem(last, list, idOf(item.id)),
      anchorId: segment.stations[shot].id,
      operation: `delete${name}`,
      failedMessage,
    }),
  }
}

export type ItemSaves<L extends ShotList> = ReturnType<typeof itemSaves<L>>
