import type { ListedSegment } from './denseRows'
import type { Draft, DraftShot } from './segmentDraft'

// The lists a shot's row holds beside its readings, of things on or off the shot, each with a key of its own: its line
// markers and its unsurveyed lines.
export type ShotList = 'lineMarkers' | 'unsurveyedLines'

export type ShotItem<L extends ShotList> = DraftShot[L][number]

// The item with this key in a list of the shots' rows, and its shot's position along the segment, or null where it has
// gone from the segment.
export function findOnShot<L extends ShotList>(
  segment: ListedSegment,
  list: L,
  key: string,
): { shot: number; item: ShotItem<L> } | null {
  for (const [shot, row] of segment.shots.entries()) {
    const item = (row[list] as ShotItem<L>[]).find((found) => found.key === key)
    if (item) {
      return { shot, item }
    }
  }
  return null
}

// The draft with a list of the row of the shot at this position along the segment changed.
export function withShotItems<L extends ShotList>(
  draft: Draft,
  list: L,
  shot: number,
  change: (items: ShotItem<L>[]) => ShotItem<L>[],
): Draft {
  return {
    ...draft,
    shots: draft.shots.map((row, index) =>
      index === shot ? { ...row, [list]: change(row[list]) } : row,
    ),
  }
}

// Whether an item already has each of the changed values.
function unchanged<L extends ShotList>(
  item: ShotItem<L>,
  changes: Partial<ShotItem<L>>,
) {
  return Object.entries(changes).every(
    ([field, value]) => item[field as keyof ShotItem<L>] === (value as unknown),
  )
}

// Changes the item with this key in a list of the shots' rows, keeping its place among the others on its shot. A
// change to what it already is, or to an item that has gone, leaves the draft as it was.
export function changeOnShot<L extends ShotList>(
  draft: Draft,
  list: L,
  key: string,
  changes: Partial<ShotItem<L>>,
): Draft {
  const found = findOnShot(draft, list, key)
  if (found === null || unchanged(found.item, changes)) {
    return draft
  }
  return withShotItems(draft, list, found.shot, (items) =>
    items.map((item) => (item.key === key ? { ...item, ...changes } : item)),
  )
}

// Where a drag took an item from: its shot's position along the segment, and order, its place among the others in its
// list on that shot, counting from 0.
export type TakenFrom = { shot: number; order: number }

// Moves the item with this key in a list of the shots' rows to the shot at this position along the segment, with
// changes, given where a drag took it from. On its own shot it keeps its place among the others there. Onto another
// shot it is added after the others there, except on the shot the drag took it from, where it goes back to its place
// among them, so a drag away and back leaves the draft as it was. It keeps the rest, its id among them, so a saved one
// moved to another shot is saved there. A move to where it already is, of an item that has gone, or to a shot the draft
// doesn't have, leaves the draft as it was.
export function moveOnShot<L extends ShotList>(
  draft: Draft,
  list: L,
  key: string,
  shot: number,
  changes: Partial<ShotItem<L>>,
  from: TakenFrom,
): Draft {
  const found = findOnShot(draft, list, key)
  if (
    found === null ||
    draft.shots[shot] === undefined ||
    (found.shot === shot && unchanged(found.item, changes))
  ) {
    return draft
  }
  const moved = { ...found.item, ...changes }
  if (found.shot === shot) {
    return withShotItems(draft, list, shot, (items) =>
      items.map((item) => (item.key === key ? moved : item)),
    )
  }
  const taken = withShotItems(draft, list, found.shot, (items) =>
    items.filter((item) => item.key !== key),
  )
  return withShotItems(taken, list, shot, (items) =>
    shot === from.shot
      ? [...items.slice(0, from.order), moved, ...items.slice(from.order)]
      : [...items, moved],
  )
}

// Removes the item with this key from a list of the shots' rows. One that has gone leaves the draft as it was.
export function removeFromShot<L extends ShotList>(
  draft: Draft,
  list: L,
  key: string,
): Draft {
  const found = findOnShot(draft, list, key)
  return found === null
    ? draft
    : withShotItems(draft, list, found.shot, (items) =>
        items.filter((item) => item.key !== key),
      )
}
