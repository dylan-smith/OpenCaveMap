import Box from '@mui/material/Box'
import type { ReactNode } from 'react'
import { fullWindowHeight } from '../../fullWindow'

// The layout of a map beside a dense list, which map mode and the project map share: across the window below the app
// header, a column on the left and children, the map, filling the rest, edge to edge. The column holds titleLine (the
// link back and the heading) at the top, and column below it, which has the rest of the height to share out. With
// columnHiddenOnPhone, a phone-width screen has no column: titleLine is above the map, which has the screen's width.
function MapLayout({
  titleLine,
  column,
  columnHiddenOnPhone = false,
  children,
}: {
  titleLine: ReactNode
  column: ReactNode
  columnHiddenOnPhone?: boolean
  children: ReactNode
}) {
  return (
    <Box
      sx={[
        {
          display: 'grid',
          // The left column as wide as it needs (see below), and the map the rest.
          gridTemplateColumns: 'auto minmax(0, 1fr)',
          // One row of the grid's height, which the map's shape can't stretch.
          gridTemplateRows: 'minmax(0, 1fr)',
          height: fullWindowHeight,
          minHeight: 400,
          // The surface a card's would be, with no card's edge or shadow.
          bgcolor: 'background.paper',
        },
        columnHiddenOnPhone &&
          ((theme) => ({
            [theme.breakpoints.down('sm')]: {
              gridTemplateColumns: 'minmax(0, 1fr)',
              gridTemplateRows: 'auto minmax(0, 1fr)',
            },
          })),
      ]}
    >
      <Box
        sx={[
          {
            // As wide as the dense list's columns, its padding and border need (see DenseReadings), with the column's
            // own padding and its divider outside that.
            width: 300,
            boxSizing: 'content-box',
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 1,
            p: 2,
            borderRight: 1,
            borderColor: 'divider',
          },
          columnHiddenOnPhone &&
            ((theme) => ({
              [theme.breakpoints.down('sm')]: {
                width: 'auto',
                p: 1,
                borderRight: 0,
                borderBottom: 1,
                borderColor: 'divider',
              },
            })),
        ]}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {titleLine}
        </Box>
        <Box
          sx={{
            // No box of its own, so what is in it is laid out as the column's.
            display: columnHiddenOnPhone
              ? { xs: 'none', sm: 'contents' }
              : 'contents',
          }}
        >
          {column}
        </Box>
      </Box>
      {children}
    </Box>
  )
}

export default MapLayout
