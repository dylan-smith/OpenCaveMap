import type { AdminUser } from './api'
import { userColumns } from './userColumns'
import type { SortDirection, UserColumnId } from './userColumns'

export type UserSort = { column: UserColumnId; direction: SortDirection }

// How the table opens.
export const openingSort: UserSort = {
  column: 'lastActive',
  direction: 'desc',
}

function columnOf(id: UserColumnId) {
  return userColumns.find((column) => column.id === id)!
}

// The sort after a click on a column's header: by that column, or the other way round when it already is.
export function sortAfterClick(
  sort: UserSort,
  clicked: UserColumnId,
): UserSort {
  return sort.column === clicked
    ? { column: clicked, direction: sort.direction === 'asc' ? 'desc' : 'asc' }
    : { column: clicked, direction: columnOf(clicked).firstDirection }
}

function compareValues(a: string | number, b: string | number) {
  return typeof a === 'number' && typeof b === 'number'
    ? a - b
    : String(a).localeCompare(String(b), undefined, { sensitivity: 'base' })
}

// Users with nothing in the column come last in both directions.
export function sortUsers(users: AdminUser[], sort: UserSort) {
  const { sortValue } = columnOf(sort.column)
  const sign = sort.direction === 'asc' ? 1 : -1
  return users.toSorted((a, b) => {
    const [valueA, valueB] = [sortValue(a), sortValue(b)]
    if (valueA === null || valueB === null) {
      return Number(valueA === null) - Number(valueB === null)
    }
    return sign * compareValues(valueA, valueB)
  })
}
