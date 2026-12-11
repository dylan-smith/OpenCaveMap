import { memo, useId } from 'react'
import type { KeyboardEvent } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { stationKeyAction } from './readingKeys'
import type { RowHandlers } from './rowHandlers'
import { rowGap, rowHighlightSx } from './rowHighlight'
import { readingMaxLength, rowField } from './segmentDraft'
import type { DraftShot, DraftStation } from './segmentDraft'

// Station and shot labels share a width so their fields line up. A shot row is indented beside the line joining
// its two stations, which starts under the centre of each station's dot.
const dotSize = 16
const labelWidth = 120
const shotIndent = 32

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

  // Alt+I and Alt+R in the depth press the row's buttons (see stationKeyAction).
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
      {/* Out of the Tab order, like the notes, so Tab keeps to the readings. Alt+I and Alt+R in the depth press them
          from the keyboard. Each name says which station it acts on, since every station has a pair. */}
      <Box sx={{ display: 'flex', mt: 0.5 }}>
        <Button
          size="small"
          tabIndex={-1}
          aria-label={`Insert station after ${label}`}
          onClick={onInsertAfter}
          sx={{ whiteSpace: 'nowrap' }}
        >
          Insert station
        </Button>
        <Button
          size="small"
          color="error"
          tabIndex={-1}
          aria-label={`Remove ${label}`}
          disabled={!canRemove}
          onClick={onRemove}
        >
          Remove
        </Button>
      </Box>
    </Box>
  )
})

// A flagged shot is marked with a warning border, and also in words, so it doesn't rely on colour. Its distance and
// azimuth are described by the message, so a screen reader reads it on reaching either.
export const ShotRow = memo(function ShotRow({
  label,
  unit,
  shot,
  highlighted,
  distanceMessage,
  azimuthMessage,
  noteMessage,
  handlers,
}: {
  label: string
  unit: string
  shot: DraftShot
  highlighted: boolean
  distanceMessage: string | undefined
  azimuthMessage: string | undefined
  noteMessage: string | undefined
  handlers: RowHandlers
}) {
  const { key } = shot
  const id = useId()
  const reviewId = `${id}-review`
  // A flagged shot's line is wider, still centred under the stations' dots, with the fields where they were.
  const lineWidth = shot.review ? 4 : 2

  // MUI describes a field by its message, and this replaces that, so the message's id is included here.
  function describedBy(field: 'distance' | 'azimuth', message?: string) {
    const ids = [
      message ? `${id}-${field}-helper-text` : null,
      shot.review ? reviewId : null,
    ].filter((value) => value !== null)
    return ids.length > 0 ? ids.join(' ') : undefined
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
        // The highlight is placed from inside the line, which is the row's left border. The padding is the gap above the
        // shot's fields and the gap above the next station's.
        ...rowHighlightSx(highlighted, {
          inset: dotSize / 2 + lineWidth / 2,
          gapBelow: true,
        }),
        ml: `${dotSize / 2 - lineWidth / 2}px`,
        pl: `${shotIndent - dotSize / 2 - lineWidth / 2}px`,
        py: `${rowGap}px`,
        borderLeft: `${lineWidth}px solid`,
        borderColor: shot.review ? 'warning.main' : 'divider',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'flex-start',
        gap: 1,
      }}
    >
      <Typography
        color="text.secondary"
        sx={{
          // Lines the shot's fields up with the stations'.
          minWidth: labelWidth + dotSize - shotIndent,
          pt: 1,
          whiteSpace: 'nowrap',
        }}
      >
        {label}
      </Typography>
      <TextField
        id={`${id}-distance`}
        size="small"
        label={`Distance (${unit})`}
        value={shot.distance}
        inputRef={handlers.inputRef(rowField(key, 'distance'))}
        onKeyDown={(event) => handlers.readingKeyDown(key, 'distance', event)}
        onChange={(event) =>
          handlers.changeShot(key, { distance: event.target.value })
        }
        error={Boolean(distanceMessage)}
        helperText={distanceMessage}
        sx={{ width: 130 }}
        slotProps={{
          htmlInput: {
            'aria-label': `${label} distance (${unit})`,
            'aria-describedby': describedBy('distance', distanceMessage),
            inputMode: 'decimal',
            maxLength: readingMaxLength,
          },
        }}
      />
      <TextField
        id={`${id}-azimuth`}
        size="small"
        label="Azimuth (°)"
        value={shot.azimuth}
        inputRef={handlers.inputRef(rowField(key, 'azimuth'))}
        onKeyDown={(event) => handlers.readingKeyDown(key, 'azimuth', event)}
        onChange={(event) =>
          handlers.changeShot(key, { azimuth: event.target.value })
        }
        error={Boolean(azimuthMessage)}
        helperText={azimuthMessage}
        sx={{ width: 110 }}
        slotProps={{
          htmlInput: {
            'aria-label': `${label} azimuth (°)`,
            'aria-describedby': describedBy('azimuth', azimuthMessage),
            inputMode: 'decimal',
            maxLength: readingMaxLength,
          },
        }}
      />
      <TextField
        size="small"
        label="Note"
        value={shot.note}
        inputRef={handlers.inputRef(rowField(key, 'note'))}
        onKeyDown={(event) =>
          handlers.noteKeyDown(rowField(key, 'azimuth'), event)
        }
        onChange={(event) =>
          handlers.changeShot(key, { note: event.target.value })
        }
        error={Boolean(noteMessage)}
        helperText={noteMessage}
        sx={{ flex: 1, minWidth: 160 }}
        slotProps={{
          // Notes are occasional, so Tab skips them. Alt+N in a reading reaches one.
          htmlInput: { 'aria-label': `${label} note`, tabIndex: -1 },
        }}
      />
      {shot.review && (
        <Box
          sx={{
            flexBasis: '100%',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            columnGap: 1,
          }}
        >
          <Typography id={reviewId} variant="body2">
            <Box component="span" aria-hidden sx={{ color: 'warning.main' }}>
              ⚠{' '}
            </Box>
            <strong>Check this shot:</strong> it now joins different stations,
            so its distance and azimuth need checking.
          </Typography>
          {/* In the Tab order after the azimuth, so the keyboard can confirm the shot as it passes. */}
          <Button
            size="small"
            aria-label={`${label} distance and azimuth are right`}
            onClick={() => handlers.confirmShot(key)}
          >
            Distance and azimuth are right
          </Button>
        </Box>
      )}
    </Box>
  )
})
