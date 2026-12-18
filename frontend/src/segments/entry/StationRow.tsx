import { memo } from 'react'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { endOfLineToggle } from './endOfLineToggle'
import { openWaterToggle } from './openWaterToggle'
import RowMenu from './RowMenu'
import { useRowMenu } from './rowMenuState'
import type { RowHandlers } from './rowHandlers'
import { rowHighlightSx } from './rowHighlight'
import { dotSize, labelWidth } from './rowLayout'
import { readingMaxLength, rowField } from './segmentDraft'
import type { DraftStation } from './segmentDraft'

// Every field's accessible name includes the row's label, so a screen reader says which reading it's on, and the
// unit, m or ft, the depth is in. A station in open water, or an end of line, shows a chip saying so beside its label,
// open water's first, and the row's menu marks or unmarks each. A row is memoised and given only values and handlers that stay the same while its
// own entries do, so typing in one row doesn't render the others (see useRowHandlers).
export const StationRow = memo(function StationRow({
  label,
  unit,
  station,
  canRemove,
  highlighted,
  depthMessage,
  noteMessage,
  handlers,
}: {
  label: string
  unit: string
  station: DraftStation
  canRemove: boolean
  highlighted: boolean
  depthMessage: string | undefined
  noteMessage: string | undefined
  handlers: RowHandlers
}) {
  const { key } = station
  const openWaterItem = openWaterToggle(station.openWater)
  const endOfLineItem = endOfLineToggle(station.endOfLine)
  const { buttonRef, menu } = useRowMenu()

  return (
    <Box
      data-testid="segment-row"
      data-highlighted={highlighted || undefined}
      onFocus={() => handlers.focused(key)}
      onBlur={handlers.blurred}
      onPointerEnter={(event) => handlers.hovered(key, event)}
      onPointerLeave={handlers.hoverEnded}
      sx={{
        // A station's gap above is the shot row's padding before it, or the form's gap before the first.
        ...rowHighlightSx(highlighted, { gapAbove: true }),
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'flex-start',
        gap: 1,
      }}
    >
      <Box
        aria-hidden
        sx={{
          width: dotSize,
          height: dotSize,
          mt: 1.25,
          borderRadius: '50%',
          bgcolor: 'primary.main',
          flexShrink: 0,
        }}
      />
      {/* The label and then the station's chip, which lines up after it and wraps onto a line beneath it. The box is the
          label column's width, so the station's fields line up with the other rows'. */}
      <Box
        sx={{
          width: labelWidth,
          flexShrink: 0,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-start',
          columnGap: 1,
          rowGap: 0.5,
        }}
      >
        <Typography sx={{ pt: 1, fontWeight: 700, whiteSpace: 'nowrap' }}>
          {label}
        </Typography>
        {/* Beside the label, not in it, so the label's text stays the row's name. */}
        {station.openWater && <Chip size="small" label="Open water" />}
        {station.endOfLine && <Chip size="small" label="End of line" />}
      </Box>
      <TextField
        size="small"
        label={`Depth (${unit})`}
        value={station.depth}
        inputRef={handlers.inputRef(rowField(key, 'depth'))}
        onKeyDown={(event) => {
          handlers.readingKeyDown(key, 'depth', event)
          menu.openOnMenuKey(event)
        }}
        onChange={(event) =>
          handlers.changeStation(key, { depth: event.target.value })
        }
        error={Boolean(depthMessage)}
        helperText={depthMessage}
        sx={{ width: 130 }}
        slotProps={{
          htmlInput: {
            'aria-label': `${label} depth (${unit})`,
            inputMode: 'decimal',
            maxLength: readingMaxLength,
          },
        }}
      />
      <TextField
        size="small"
        label="Note"
        value={station.note}
        inputRef={handlers.inputRef(rowField(key, 'note'))}
        onKeyDown={(event) =>
          handlers.noteKeyDown(rowField(key, 'depth'), event)
        }
        onChange={(event) =>
          handlers.changeStation(key, { note: event.target.value })
        }
        error={Boolean(noteMessage)}
        helperText={noteMessage}
        sx={{ flex: 1, minWidth: 160 }}
        slotProps={{
          // Notes are occasional, so Tab skips them. Alt+N in a reading reaches one.
          htmlInput: { 'aria-label': `${label} note`, tabIndex: -1 },
        }}
      />
      <RowMenu
        name={`${label} actions`}
        menu={menu}
        buttonRef={buttonRef}
        items={[
          {
            text: openWaterItem.text,
            onChoose: () =>
              handlers.markOpenWater(key, openWaterItem.openWater),
          },
          {
            text: endOfLineItem.text,
            onChoose: () =>
              handlers.markEndOfLine(key, endOfLineItem.endOfLine),
          },
          {
            text: 'Insert station',
            onChoose: () => handlers.askToInsertAfter(key),
          },
          {
            text: 'Remove station',
            onChoose: () => handlers.askToRemove(key),
            disabled: !canRemove,
            destructive: true,
          },
        ]}
      />
    </Box>
  )
})
