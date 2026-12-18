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
import { arrowColors } from '../map/arrowColors'
import type { PanelContents } from './arrowPanelState'
import { colorChoices } from './arrowWording'
import type { LineMarkerChange } from './lineMarkerDraft'
import MapItemPanel from './MapItemPanel'

// An arrow's panel, open at the arrow on the segment map (see MapItemPanel): headed with the shot it is on, and holding
// its direction, as the two stations it can point towards, its color, from the fixed list, each shown with a swatch,
// and its note. Each change is reported as it is made.
function ArrowPanel({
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
        <FormControl>
          <FormLabel id={directionId}>Direction</FormLabel>
          <RadioGroup
            aria-labelledby={directionId}
            value={panel.direction}
            onChange={(event) =>
              onChange({
                direction: event.target.value as LineMarkerDirection,
              })
            }
          >
            {panel.directions.map((choice) => (
              <FormControlLabel
                key={choice.value}
                value={choice.value}
                control={<Radio size="small" />}
                label={choice.label}
              />
            ))}
          </RadioGroup>
        </FormControl>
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
                  bgcolor: arrowColors[choice.value].fill,
                  borderColor: arrowColors[choice.value].outline,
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

export default ArrowPanel
