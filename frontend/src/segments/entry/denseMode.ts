import type { KeyboardEvent, MouseEvent } from 'react'
import { activateOnKey } from './activateOnKey'
import { controlBox, plainBox } from './controlBox'
import { editOnClick } from './denseClick'
import type { DenseRow } from './denseRows'

// All that differs between a dense list that is one control and one that is only read: its box's name and handlers, how
// the box looks, the caption at its top, or null for none, and the field a click on a row lands on, if it lands on one.
type DenseMode = {
  box: {
    'aria-label': string
    onClick?: (event: MouseEvent) => void
    onKeyDown?: (event: KeyboardEvent) => void
  }
  boxSx: typeof controlBox | typeof plainBox
  caption: string | null
  landsOn: (row: DenseRow) => string | undefined
}

// With onEdit, the list of the segment with this number is a control that switches to edit mode, given the field to
// land on, or null for the top. Without it, the list is only read.
export function denseMode(
  segmentNumber: number,
  onEdit: ((field: string | null) => void) | undefined,
): DenseMode {
  if (onEdit === undefined) {
    return {
      box: { 'aria-label': `Readings of segment ${segmentNumber}` },
      boxSx: plainBox,
      caption: null,
      landsOn: () => undefined,
    }
  }
  return {
    box: {
      'aria-label': 'Edit readings',
      onClick: editOnClick(onEdit),
      onKeyDown: activateOnKey(() => onEdit(null)),
    },
    boxSx: controlBox,
    caption: 'Click to edit',
    landsOn: (row) => row.landsOn,
  }
}
