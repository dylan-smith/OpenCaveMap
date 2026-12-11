import { alpha } from '@mui/material/styles'
import type { Theme } from '@mui/material/styles'

// How far left of the form's edge a highlight reaches, so its bar is clear of the stations' dots and the shots' line.
const gutter = 12
const barWidth = 4

const tint = (theme: Theme) => alpha(theme.palette.secondary.main, 0.1)

// The space between one row's fields and the next's, in px. A row's fields' floating labels sit on their top edges, so
// they reach up into the gap above the row.
export const rowGap = 12

// How far a floating label's box rises above its field's top edge: MUI's outlined label is moved up 9px when it floats.
const labelRise = 9

// How far below the top of a floating label's box its letters start, as measured on screen: the box is a line of text,
// taller than the letters in it.
const labelInk = 5

// Where two rows divide, below the upper row's fields: the middle of the blank space the eye sees between their
// outlines and the letters of the lower row's floating labels.
const divide = (rowGap - labelRise + labelInk) / 2

// Where a row is, for its highlight: how far right of the form's edge it starts (inset), whether the gap above it lies
// outside its box (gapAbove, as a station's does, in the shot row's padding before it), and whether the next row's gap
// lies inside its box (gapBelow, as a shot row's padding does).
export type RowArea = { inset?: number; gapAbove?: boolean; gapBelow?: boolean }

// A station or shot row's highlight: a tinted background and a bar on its left edge, in the colour the segment map
// highlights in, so it doesn't rely on the tint alone. It covers the row from where it divides from the row above,
// with its floating labels, to where it divides from the row below, so neighbouring rows' highlights meet without
// overlapping. It is drawn behind the row and takes no space, so the row's fields stay where they are.
export function rowHighlightSx(
  highlighted: boolean,
  { inset = 0, gapAbove = false, gapBelow = false }: RowArea = {},
) {
  return {
    position: 'relative',
    isolation: 'isolate',
    ...(highlighted && {
      '&::before': {
        content: '""',
        position: 'absolute',
        zIndex: -1,
        top: gapAbove ? divide - rowGap : divide,
        bottom: gapBelow ? rowGap - divide : -divide,
        right: 0,
        left: -(gutter + inset),
        borderLeft: `${barWidth}px solid`,
        borderColor: 'secondary.main',
        bgcolor: tint,
        pointerEvents: 'none',
      },
    }),
  } as const
}

// The same highlight on a table's row, where a box drawn behind the row would be laid out as one of its cells: the row
// is tinted, and the bar is drawn over the left edge of its header cell, which comes first, so the cells stay where
// they are. That cell needs tableRowBarSpace of padding on its left, the bar and a gap to clear its text. These are
// the row's props, marking it data-highlighted as the form's rows are.
export const tableRowBarSpace = barWidth + 8

export function tableRowHighlight(highlighted: boolean) {
  if (!highlighted) {
    return {}
  }
  return {
    'data-highlighted': true,
    sx: {
      bgcolor: tint,
      '& > th:first-of-type': {
        boxShadow: (theme: Theme) =>
          `inset ${barWidth}px 0 0 0 ${theme.palette.secondary.main}`,
      },
    },
  } as const
}
