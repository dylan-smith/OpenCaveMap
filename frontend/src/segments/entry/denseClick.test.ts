import type { MouseEvent } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { clickEdits, editOnClick } from './denseClick'

describe('clickEdits', () => {
  it.each([
    ['switches when there is no selection', null, true],
    [
      'switches when the selection selects nothing',
      { isCollapsed: true },
      true,
    ],
    [
      "doesn't switch when the click ends a selection of text",
      { isCollapsed: false },
      false,
    ],
  ])('%s', (_, selection, expected) => {
    expect(clickEdits(selection)).toBe(expected)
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
