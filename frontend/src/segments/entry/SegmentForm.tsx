import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useRef } from 'react'
import { lengthUnit } from '../readings'
import { rejectionSummary, shotsToCheck } from './messages'
import type { RowFocus } from './rowFocus'
import { rowField, shotLabel, stationLabel } from './segmentDraft'
import type { Draft } from './segmentDraft'
import type { SegmentEditing } from './segmentEditing'
import { ShotRow, StationRow } from './SegmentRows'
import StationChangeDialog from './StationChangeDialog'

// The entry screen's form: the segment's own fields, a row for each station and shot, the messages from a refused
// save, and the buttons. onDelete is null for a segment that isn't saved yet, which has nothing to delete.
function SegmentForm({
  draft,
  editing,
  rowFocus,
  saving,
  deleting,
  saveError,
  deleteError,
  onSave,
  onDelete,
}: {
  draft: Draft
  editing: SegmentEditing
  rowFocus: RowFocus
  saving: boolean
  deleting: boolean
  saveError: string
  deleteError: string
  // Given whether the survey date field holds a partly typed date.
  onSave: (surveyDateIncomplete: boolean) => void
  onDelete: (() => void) | null
}) {
  const {
    messages,
    reviewRefused,
    message,
    update,
    updateStation,
    updateShot,
    addShotAndStation,
    stationChange,
    inputRef,
    handleReadingKeyDown,
    handleNoteKeyDown,
  } = editing
  const surveyDateRef = useRef<HTMLInputElement>(null)
  const busy = saving || deleting
  const flagged = draft.shots.filter((shot) => shot.review).length

  return (
    // The API validates what's entered, so the browser doesn't.
    <Box
      component="form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        // A partly typed date has no value, as a blank one hasn't, and fires no change, so the field is asked.
        onSave(surveyDateRef.current?.validity.badInput ?? false)
      }}
      sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
    >
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField
          size="small"
          type="date"
          label="Survey date"
          inputRef={surveyDateRef}
          value={draft.surveyDate}
          onChange={(event) => update({ surveyDate: event.target.value })}
          error={Boolean(message('surveyDate'))}
          helperText={message('surveyDate')}
          slotProps={{
            inputLabel: { shrink: true },
            // The last date the API can read, which also keeps the year to four digits.
            htmlInput: { max: '9999-12-31' },
          }}
        />
        <TextField
          size="small"
          label="Name"
          value={draft.name}
          onChange={(event) => update({ name: event.target.value })}
          error={Boolean(message('name'))}
          helperText={message('name')}
          sx={{ flex: 1 }}
        />
      </Stack>
      <TextField
        size="small"
        label="Segment note"
        value={draft.note}
        onChange={(event) => update({ note: event.target.value })}
        error={Boolean(message('note'))}
        helperText={message('note')}
        multiline
        fullWidth
      />

      {/* Tab skips the notes and the stations' buttons, so the screen names the keys that reach them. A phone or
          tablet worked by touch alone has no keyboard to press them on, so it leaves this out. CSS can't ask about
          a keyboard, so it asks whether anything can hover, as a mouse or trackpad can. */}
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ '@media (any-hover: none)': { display: 'none' } }}
      >
        Keyboard: from a depth, distance or azimuth, Alt+N moves to that
        row&apos;s note. From a station&apos;s depth, Alt+I inserts a station
        after it and Alt+R removes the station.
      </Typography>
      <Box>
        {draft.stations.map((station, index) => {
          const shot = draft.shots.at(index)
          return (
            <Box key={station.key}>
              <StationRow
                label={stationLabel(draft, index)}
                unit={lengthUnit(draft.unitSystem)}
                station={station}
                canRemove={draft.stations.length > 2}
                onInsertAfter={() =>
                  stationChange.askToInsertAfter(station.key)
                }
                onRemove={() => stationChange.askToRemove(station.key)}
                message={(field) => message(rowField(station.key, field))}
                onChange={(changes) => updateStation(station.key, changes)}
                inputRef={(field) => inputRef(rowField(station.key, field))}
                onReadingKeyDown={(field, event) =>
                  handleReadingKeyDown(station.key, field, event)
                }
                onNoteKeyDown={(event) =>
                  handleNoteKeyDown(rowField(station.key, 'depth'), event)
                }
                onFocus={() => rowFocus.rowFocused(station.key)}
                onBlur={rowFocus.rowBlurred}
                highlighted={rowFocus.highlightedRow === station.key}
                onPointerEnter={(event) =>
                  rowFocus.rowPointed(station.key, event.pointerType)
                }
                onPointerLeave={rowFocus.pointerLeft}
              />
              {shot && (
                <ShotRow
                  label={shotLabel(draft, index)}
                  unit={lengthUnit(draft.unitSystem)}
                  shot={shot}
                  message={(field) => message(rowField(shot.key, field))}
                  onChange={(changes) => updateShot(shot.key, changes)}
                  onConfirm={() => updateShot(shot.key, { review: false })}
                  inputRef={(field) => inputRef(rowField(shot.key, field))}
                  onReadingKeyDown={(field, event) =>
                    handleReadingKeyDown(shot.key, field, event)
                  }
                  onNoteKeyDown={(event) =>
                    handleNoteKeyDown(rowField(shot.key, 'azimuth'), event)
                  }
                  onFocus={() => rowFocus.rowFocused(shot.key)}
                  onBlur={rowFocus.rowBlurred}
                  highlighted={rowFocus.highlightedRow === shot.key}
                  onPointerEnter={(event) =>
                    rowFocus.rowPointed(shot.key, event.pointerType)
                  }
                  onPointerLeave={rowFocus.pointerLeft}
                />
              )}
            </Box>
          )
        })}
      </Box>
      <StationChangeDialog {...stationChange.dialog} />
      <Box>
        <Button onClick={addShotAndStation}>Add shot and station</Button>
      </Box>

      {messages && (
        <Alert severity="error">
          {rejectionSummary(messages)}
          {messages.general.length > 0 && (
            <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
              {messages.general.map((text, index) => (
                <li key={index}>{text}</li>
              ))}
            </Box>
          )}
        </Alert>
      )}
      {reviewRefused && flagged > 0 && (
        <Alert severity="error">
          This segment can&apos;t be saved until its flagged shots are checked.{' '}
          {shotsToCheck(flagged)}
        </Alert>
      )}
      {saveError && <Alert severity="error">{saveError}</Alert>}
      {deleteError && <Alert severity="error">{deleteError}</Alert>}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        <Button type="submit" variant="contained" disabled={busy}>
          {saving ? 'Saving…' : 'Save segment'}
        </Button>
        {/* type="button", so Enter in a field never deletes. */}
        {onDelete && (
          <Button
            type="button"
            color="error"
            variant="outlined"
            disabled={busy}
            onClick={onDelete}
          >
            {deleting ? 'Deleting…' : 'Delete segment'}
          </Button>
        )}
      </Stack>
    </Box>
  )
}

export default SegmentForm
