import { alpha } from '@mui/material/styles'
import type { Theme } from '@mui/material/styles'

// How far left of the form's edge a highlight reaches, so its bar is clear of the stations' dots and the shots' line.
const gutter = 12
const barWidth = 4

const tint = (theme: Theme) => alpha(theme.palette.secondary.main, 0.1)

// A station or shot row's highlight: a tinted background and a bar on its left edge, in the colour the segment map
// highlights in, so it doesn't rely on the tint alone. It is drawn behind the row and takes no space, so the row's
// fields stay where they are. inset is how far right of the form's edge the row itself starts.
export function rowHighlightSx(highlighted: boolean, inset = 0) {
  return {
    position: 'relative',
    isolation: 'isolate',
    ...(highlighted && {
      '&::before': {
        content: '""',
        position: 'absolute',
        zIndex: -1,
        top: 0,
        bottom: 0,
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
// they are. That cell needs at least tableRowBarSpace of padding on its left, for the bar to clear its text.
export const tableRowBarSpace = 12

export function tableRowHighlightSx(highlighted: boolean) {
  return highlighted
    ? ({
        bgcolor: tint,
        '& > th:first-of-type': {
          boxShadow: (theme: Theme) =>
            `inset ${barWidth}px 0 0 0 ${theme.palette.secondary.main}`,
        },
      } as const)
    : {}
}
