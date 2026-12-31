// What names an item added on the project map, a line marker or an unsurveyed line, from before the API has stored it.
export type NewItemId = `new-${number}`

// What names an item on the project map as it is drawn: the id the API stores it with, or, for one added since the page
// opened, the name it was added with, which it keeps once it is stored (see itemSaves).
export type ItemId = number | NewItemId

let added = 0

export function newItemId(): NewItemId {
  added += 1
  return `new-${added}`
}
