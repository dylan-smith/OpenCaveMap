import { useEffect, useRef } from 'react'

// Where a scrolling list's content must be scrolled to, its new scrollTop, to bring a row into view by the shortest
// scroll, or null where the row is in view already. The row's top and bottom are in the content's own coordinates, and
// the view is the part of the content shown. A row taller than the view is brought to its top. A list scrolls in whole
// pixels, and a row can start at a part of one, so the scroll goes just past the row rather than stop short of it.
export function scrollToShow(
  row: { top: number; bottom: number },
  view: { scrollTop: number; height: number },
): number | null {
  if (row.top < view.scrollTop) {
    return Math.floor(row.top)
  }
  if (row.bottom > view.scrollTop + view.height) {
    return Math.min(Math.floor(row.top), Math.ceil(row.bottom - view.height))
  }
  return null
}

// Scrolls the list given the returned ref to bring the row with this key into view, when it changes to a row that is
// out of view. Only the list itself scrolls, never the page around it, as scrollIntoView would. The list's rows carry
// their key in data-row-key.
export function useScrollToRow<T extends HTMLElement>(rowKey: string | null) {
  const listRef = useRef<T>(null)

  useEffect(() => {
    const list = listRef.current
    if (rowKey === null || list === null) {
      return
    }
    const row = Array.from(
      list.querySelectorAll<HTMLElement>('[data-row-key]'),
    ).find((element) => element.dataset.rowKey === rowKey)
    if (row === undefined) {
      return
    }
    const rowBox = row.getBoundingClientRect()
    const listBox = list.getBoundingClientRect()
    const contentTop = listBox.top + list.clientTop - list.scrollTop
    // The view's height is measured from the list's box, less its borders, as clientHeight is rounded to a whole pixel
    // and can be up to half of one taller than what is shown. The list never scrolls sideways, so has no scroll bar
    // along its bottom.
    const style = getComputedStyle(list)
    const height =
      listBox.height -
      parseFloat(style.borderTopWidth) -
      parseFloat(style.borderBottomWidth)
    const scrollTop = scrollToShow(
      { top: rowBox.top - contentTop, bottom: rowBox.bottom - contentTop },
      { scrollTop: list.scrollTop, height },
    )
    if (scrollTop !== null) {
      list.scrollTop = scrollTop
    }
  }, [rowKey])

  return listRef
}
