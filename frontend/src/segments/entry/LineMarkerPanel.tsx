import Box from '@mui/material/Box'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormLabel from '@mui/material/FormLabel'
import MenuItem from '@mui/material/MenuItem'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import TextField from '@mui/material/TextField'
import { useId } from 'react'
import type { LineMarkerColor, LineMarkerDirection } from '../api'
import { lineMarkerColors } from '../map/lineMarkerColors'
import type { LineMarkerChange } from './lineMarkerDraft'
import type { PanelContents } from './lineMarkerPanelState'
import { colorChoices } from './lineMarkerWording'
import MapItemPanel from './MapItemPanel'

// A line marker's panel, open at the line marker on the segment map (see MapItemPanel): headed with its type and the
// shot it is on, and holding an arrow's direction, as the two stations it can point towards, its color, from the fixed
// list, each shown with a swatch, and its note. A cookie or a REM has no direction. Each change is reported as it is
// made.
function LineMarkerPanel({
  panel,
  onChange,
  onRemove,
  onClose,
}: {
  panel: PanelContents | null
  onChange: (changes: LineMarkerChange) => void
  onRemove: () => void
  onClose: () => void
}) {
  const directionId = useId()
  return (
    panel && (
      <MapItemPanel
        heading={panel.heading}
        at={panel.at}
        onRemove={onRemove}
        onClose={onClose}
      >
        {panel.direction && (
          <FormControl>
            <FormLabel id={directionId}>Direction</FormLabel>
            <RadioGroup
              aria-labelledby={directionId}
              value={panel.direction.value}
              onChange={(event) =>
                onChange({
                  direction: event.target.value as LineMarkerDirection,
                })
              }
            >
              {panel.direction.choices.map((choice) => (
                <FormControlLabel
                  key={choice.value}
                  value={choice.value}
                  control={<Radio size="small" />}
                  label={choice.label}
                />
              ))}
            </RadioGroup>
          </FormControl>
        )}
        <TextField
          select
          label="Color"
          size="small"
          value={panel.color}
          onChange={(event) =>
            onChange({ color: event.target.value as LineMarkerColor })
          }
        >
          {colorChoices.map((choice) => (
            <MenuItem key={choice.value} value={choice.value}>
              <Box
                component="span"
                aria-hidden
                sx={{
                  display: 'inline-block',
                  width: 14,
                  height: 14,
                  mr: 1,
                  verticalAlign: 'middle',
                  borderRadius: 0.5,
                  border: 1,
                  bgcolor: lineMarkerColors[choice.value].fill,
                  borderColor: lineMarkerColors[choice.value].outline,
                }}
              />
              {choice.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Note"
          size="small"
          value={panel.note}
          onChange={(event) => onChange({ note: event.target.value })}
        />
      </MapItemPanel>
    )
  )
}

export default LineMarkerPanel
