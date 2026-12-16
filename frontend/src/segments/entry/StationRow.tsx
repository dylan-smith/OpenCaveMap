import { memo } from 'react'
import type { KeyboardEvent } from 'react'
import Box from '@mui/material/Box'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { stationKeyAction } from './readingKeys'
import RowMenu from './RowMenu'
import type { RowHandlers } from './rowHandlers'
import { rowHighlightSx } from './rowHighlight'
import { dotSize, labelWidth } from './rowLayout'
import { readingMaxLength, rowField } from './segmentDraft'
import type { DraftStation } from './segmentDraft'

// Every field's accessible name includes the row's label, so a screen reader says which reading it's on, and the
// unit, m or ft, the depth is in. A row is memoised and given only values and handlers that stay the same while its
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
  const onInsertAfter = () => handlers.askToInsertAfter(key)
  const onRemove = () => handlers.askToRemove(key)

  // Alt+I and Alt+R in the depth do what the row menu's items do (see stationKeyAction).
  function handleDepthKeyDown(event: KeyboardEvent) {
    handlers.readingKeyDown(key, 'depth', event)
    const action = stationKeyAction(event)
    if (action !== null) {
      event.preventDefault()
    }
    if (action === 'insert') {
      onInsertAfter()
    } else if (action === 'remove' && canRemove) {
      onRemove()
    }
  }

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
      <Typography
        sx={{
          minWidth: labelWidth,
          pt: 1,
          fontWeight: 700,
          whiteSpace: 'nowrap',
        }}
      >
        {label}
      </Typography>
      <TextField
        size="small"
        label={`Depth (${unit})`}
        value={station.depth}
        inputRef={handlers.inputRef(rowField(key, 'depth'))}
        onKeyDown={handleDepthKeyDown}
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
        items={[
          { label: 'Insert station', onChoose: onInsertAfter },
          {
            label: 'Remove station',
            onChoose: onRemove,
            disabled: !canRemove,
            destructive: true,
          },
        ]}
      />
    </Box>
  )
})
