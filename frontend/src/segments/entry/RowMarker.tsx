import Box from '@mui/material/Box'

// The marks edit mode draws beside its rows (see SegmentRows), scaled down for a line of the dense list: a dot for a
// station, and for a shot a line centred under the dots, running the full height of its line, so the list reads as
// stations joined by shots. A shot's number is indented from the stations', as its readings are, in the columns to the
// right of a station's depth. The mark and the number beside it are what the row shows, and are hidden from assistive
// technology, which reads the row's full label instead.
const dotSize = 8
const lineWidth = 2
const shotIndent = 12
// The height of a line of the list's text, and the cell's padding above and below it, which the shot's line runs
// through to the edges of its line.
const lineHeight = '1.43em'
const cellPaddingY = 2

function RowMarker({
  kind,
  number,
}: {
  kind: 'station' | 'shot'
  number: string
}) {
  return (
    <Box
      component="span"
      aria-hidden
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        // Its top on the line's, so the mark doesn't make the line taller.
        verticalAlign: 'top',
      }}
    >
      <Box
        component="span"
        sx={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          height: lineHeight,
          width: dotSize,
          flexShrink: 0,
        }}
      >
        <Box
          component="span"
          sx={
            kind === 'station'
              ? {
                  width: dotSize,
                  height: dotSize,
                  borderRadius: '50%',
                  bgcolor: 'primary.main',
                }
              : {
                  width: lineWidth,
                  height: `calc(${lineHeight} + ${cellPaddingY * 2}px)`,
                  my: `-${cellPaddingY}px`,
                  bgcolor: 'divider',
                }
          }
        />
      </Box>
      <Box
        component="span"
        sx={{ ml: kind === 'shot' ? `${shotIndent}px` : 0 }}
      >
        {number}
      </Box>
    </Box>
  )
}

export default RowMarker
