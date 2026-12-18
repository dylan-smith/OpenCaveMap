import type { Draft, DraftShot } from './segmentDraft'

// The lists a shot's row holds beside its readings, of things on or off the shot, each with a key of its own: its line
// markers and its unsurveyed lines.
export type ShotList = 'lineMarkers' | 'unsurveyedLines'

export type ShotItem<L extends ShotList> = DraftShot[L][number]

// The item with this key in a list of the shots' rows, and its shot's position along the segment, or null where it has
// gone from the draft.
export function findOnShot<L extends ShotList>(
  draft: Draft,
  list: L,
  key: string,
): { shot: number; item: ShotItem<L> } | null {
  for (const [shot, row] of draft.shots.entries()) {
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
      index === shot
        ? { ...row, [list]: change(row[list] as ShotItem<L>[]) }
        : row,
    ),
  }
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
  if (
    found === null ||
    Object.entries(changes).every(
      ([field, value]) =>
        found.item[field as keyof ShotItem<L>] === (value as unknown),
    )
  ) {
    return draft
  }
  return withShotItems(draft, list, found.shot, (items) =>
    items.map((item) => (item.key === key ? { ...item, ...changes } : item)),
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
