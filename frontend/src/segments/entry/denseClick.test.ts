import type { MouseEvent } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clickActs, editOnClick, rowOnClick } from './denseClick'

describe('clickActs', () => {
  it.each([
    ['acts when there is no selection', null, true],
    ['acts when the selection selects nothing', { isCollapsed: true }, true],
    [
      "doesn't act when the click ends a selection of text",
      { isCollapsed: false },
      false,
    ],
  ])('%s', (_, selection, expected) => {
    expect(clickActs(selection)).toBe(expected)
  })
})

describe('editOnClick', () => {
  // A station's line as the dense list draws it: its mark, its depth, and an empty second reading cell and note cell.
  const list = document.createElement('div')
  list.innerHTML = `
    <p data-part="caption">Click to edit</p>
    <table><tbody>
      <tr data-lands-on="station-1.depth">
        <th><span data-part="mark">3.1</span></th>
        <td data-part="depth">12.4 m</td>
        <td data-part="empty"></td>
        <td data-part="note"></td>
      </tr>
    </tbody></table>`

  const part = (name: string) => list.querySelector(`[data-part="${name}"]`)

  it.each([
    ["the row's mark", 'mark', 'station-1.depth'],
    ["the row's reading", 'depth', 'station-1.depth'],
    ["a station's empty second reading cell", 'empty', 'station-1.depth'],
    ["the row's note cell", 'note', 'station-1.depth'],
    ['the list outside its rows', 'caption', null],
  ])('lands a click on %s', (_, name, expected) => {
    const onEdit = vi.fn()

    editOnClick(onEdit)({ target: part(name) } as unknown as MouseEvent)

    expect(onEdit).toHaveBeenCalledWith(expected)
  })
})

describe('rowOnClick', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each([
    ['ignores a click that ends a selection of text', 1, 0],
    ['acts on a press from the keyboard while text is selected', 0, 1],
  ])('%s', (_, detail, times) => {
    const selected = { isCollapsed: false } as Selection
    vi.spyOn(window, 'getSelection').mockReturnValue(selected)
    const onRowClick = vi.fn()

    rowOnClick(onRowClick)({ detail } as MouseEvent)

    expect(onRowClick).toHaveBeenCalledTimes(times)
  })
})
