import type { MouseEvent } from 'react'

// A plain click acts on the list, and one that ends a drag selecting text doesn't, so that readings can be copied.
export function clickActs(selection: Pick<Selection, 'isCollapsed'> | null) {
  return selection === null || selection.isCollapsed
}

// A click on the dense list switches to edit mode. It lands on the field named by the data-lands-on attribute of the
// line that was clicked, or at the top, with nothing focused, for a click elsewhere on the list.
export function editOnClick(onEdit: (field: string | null) => void) {
  return (event: MouseEvent) => {
    if (!clickActs(window.getSelection())) {
      return
    }
    const line =
      event.target instanceof Element
        ? event.target.closest('[data-lands-on]')
        : null
    onEdit(line?.getAttribute('data-lands-on') ?? null)
  }
}

// A click on a row of the dense list, or on its button. A press of the button from the keyboard, which a browser counts
// as no clicks, acts whatever text is selected.
export function rowOnClick(onRowClick: () => void) {
  return (event: MouseEvent) => {
    if (event.detail === 0 || clickActs(window.getSelection())) {
      onRowClick()
    }
  }
}
