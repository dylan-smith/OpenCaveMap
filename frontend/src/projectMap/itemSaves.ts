import type { ProjectMap, ProjectMapSegment } from './api'
import type { ItemId } from './itemId'
import { addItem, changeItem, removeItem, renameItems } from './shotChanges'
import type { ItemChanges, ShotItem, ShotList, StoredItem } from './shotItems'
import type { MapChange } from './storedMap'

// An item with the id the API stores it with.
type Saved<T> = T & { id: number }

// The requests that save one item of a list on its own, each of which throws when the API refuses it or it fails. name
// is what a failure is tracked by, after what was being done, and failedMessage what is shown of one.
type ItemRequests<L extends ShotList> = {
  list: L
  create: (item: Omit<ShotItem<L>, 'id'>) => Promise<Saved<StoredItem<L>>>
  replace: (item: Saved<ShotItem<L>>) => Promise<void>
  remove: (id: number) => Promise<void>
  name: string
  failedMessage: string
}

// Saves the changes to a project's items of one list, its line markers or its unsurveyed lines. addition, change and
// removal give each as a change to the project map (see MapChange), of an item of a segment as it is drawn, on or off
// the shot at a position along it, and keep the station that shot runs from in its place in the drawing. An item is
// saved whole, so the changes to one wait for each other: each is made to what the one before it stored, and one that
// fails leaves the next to be made without it. A change to a new item waits for the API to store it, and fails with it.
// drawn gives a project map, as it is stored or with changes made to it, as it is to be drawn: each item added here has
// the name it was added with instead of its stored id (see ItemId), so its key stays the same once it is stored, and
// whatever holds it, as a drag or an open panel does, still has it.
export function itemSaves<L extends ShotList>({
  list,
  create,
  replace,
  remove,
  name,
  failedMessage,
}: ItemRequests<L>) {
  // The id each item added here is stored with, by the name it was added with, and the other way round.
  const storedIds = new Map<ItemId, number>()
  const addedIds = new Map<ItemId, ItemId>()
  // What each item is once the changes to it so far have ended, while any is under way.
  const latest = new Map<ItemId, Promise<Saved<ShotItem<L>>>>()
  // What an item is named on the map as it is stored.
  const idOf = (id: ItemId) => storedIds.get(id) ?? id

  // The item as it is stored, given one with no change under way.
  function storedItem(item: ShotItem<L>): Promise<Saved<ShotItem<L>>> {
    const id = idOf(item.id)
    return typeof id === 'number'
      ? Promise.resolve(Object.assign({}, item, { id }))
      : Promise.reject(new Error(failedMessage))
  }

  function queued(
    item: ShotItem<L>,
    send: (stored: Saved<ShotItem<L>>) => Promise<Saved<ShotItem<L>>>,
  ) {
    const before = latest.get(item.id) ?? storedItem(item)
    const sent = before.then(send)
    remember(
      item.id,
      sent.catch(() => before),
    )
    return sent
  }

  function remember(id: ItemId, ended: Promise<Saved<ShotItem<L>>>) {
    latest.set(id, ended)
    const forget = () => {
      if (latest.get(id) === ended) {
        latest.delete(id)
      }
    }
    void ended.then(forget, forget)
  }

  function added({ id: addedId, ...item }: ShotItem<L>) {
    const sent = create(item).then((created) => {
      storedIds.set(addedId, created.id)
      addedIds.set(created.id, addedId)
      return { ...created, shotId: item.shotId }
    })
    remember(addedId, sent)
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
      renameItems(map, list, (id) => addedIds.get(id) ?? id),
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
