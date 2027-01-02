import { memo, useId } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import RowMenu from './RowMenu'
import { useRowMenu } from './rowMenuState'
import type { RowHandlers } from './rowHandlers'
import { rowGap, rowHighlightSx } from './rowHighlight'
import { dotSize, labelWidth, shotIndent } from './rowLayout'
import { readingMaxLength, rowField, rowNoteMaxLength } from './segmentDraft'
import type { DraftShot } from './segmentDraft'
import { shotLine } from './shotLine'
import { shotTypeToggle } from './shotTypeToggle'
import { visuallyHidden } from './visuallyHidden'

// A flagged shot is marked with a warning border, and a jump shot with a dashed one and a chip, and each also in
// words, so neither relies on the line alone. A flagged shot's distance and azimuth are described by the message, so a
// screen reader reads it on reaching either. The row's menu marks the shot as a jump shot or a permanent shot. Every
// field's accessible name includes the row's label, and the row is memoised, as a station's is (see StationRow).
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
  const line = shotLine(shot)
  const lineWidth = line.width
  const typeToggle = shotTypeToggle(shot.type)
  const { buttonRef, menu } = useRowMenu()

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
        borderLeft: `${lineWidth}px ${line.style}`,
        borderColor: line.color,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'flex-start',
        gap: 1,
      }}
    >
      {/* The label and then the shot's chips, which line up after it and wrap onto lines beneath it. The box is the
          label column's width, so together they line the shot's fields up with the stations'. */}
      <Box
        sx={{
          width: labelWidth + dotSize - shotIndent,
          flexShrink: 0,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-start',
          columnGap: 1,
          rowGap: 0.5,
        }}
      >
        <Typography
          sx={{ color: 'text.secondary', pt: 1, whiteSpace: 'nowrap' }}
        >
          {label}
        </Typography>
        {/* Beside the label, not in it, so the label's text stays the row's name. It reads "Jump shot", in the
            glossary's words, where it shows the shorter "Jump". */}
        {shot.type === 'jump' && (
          <Chip
            size="small"
            // Positioned, to contain its visually hidden text.
            sx={{ position: 'relative' }}
            label={
              <>
                <span aria-hidden>Jump</span>
                <Box component="span" sx={visuallyHidden}>
                  Jump shot
                </Box>
              </>
            }
          />
        )}
      </Box>
      <TextField
        id={`${id}-distance`}
        size="small"
        label={`Distance (${unit})`}
        value={shot.distance}
        inputRef={handlers.inputRef(rowField(key, 'distance'))}
        onKeyDown={(event) => {
          handlers.readingKeyDown(key, 'distance', event)
          menu.openOnMenuKey(event)
        }}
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
        onKeyDown={(event) => {
          handlers.readingKeyDown(key, 'azimuth', event)
          menu.openOnMenuKey(event)
        }}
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
          htmlInput: {
            'aria-label': `${label} note`,
            tabIndex: -1,
            maxLength: rowNoteMaxLength,
          },
        }}
      />
      <RowMenu
        name={`${label} actions`}
        menu={menu}
        buttonRef={buttonRef}
        items={[
          {
            text: typeToggle.text,
            onChoose: () => handlers.changeShot(key, { type: typeToggle.type }),
          },
        ]}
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
