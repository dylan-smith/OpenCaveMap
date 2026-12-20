import Box from '@mui/material/Box'
import type { Point } from '../segments/map/stationPositions'
import { stationLabelOf } from '../segments/stationLabel'

// The size of a station's button, in pixels, which are the drawing's units: about a dot and its ring.
const size = 24

// A button over each spot of the project map, where it is drawn, so the keyboard can reach every station: named
// "Station" and the spot's label, such as "Station 1.4 / 2.0", and showing only a ring while it has the keyboard's
// focus. Enter or Space on one reports a press at its middle, as a click there would. The pointer passes through them
// to the drawing, which finds stations itself. A dimmed spot's button is marked disabled. Pressing it still reports
// the press, which the screen then ignores, as it ignores a click on a dimmed station.
function StationButtons({
  stations,
}: {
  stations: {
    key: number
    label: string
    at: Point
    dimmed: boolean
    press: (at: Point) => void
  }[]
}) {
  return stations.map(({ key, label, at, dimmed, press }) => (
    <Box
      key={key}
      component="button"
      type="button"
      aria-label={stationLabelOf(label)}
      aria-disabled={dimmed || undefined}
      onClick={(event) => {
        const { x, y, width, height } =
          event.currentTarget.getBoundingClientRect()
        press({ x: x + width / 2, y: y + height / 2 })
      }}
      sx={{
        position: 'absolute',
        left: at.x - size / 2,
        top: at.y - size / 2,
        width: size,
        height: size,
        p: 0,
        border: 'none',
        borderRadius: '50%',
        bgcolor: 'transparent',
        pointerEvents: 'none',
        outline: 'none',
        '&:focus-visible': {
          outline: '3px solid',
          outlineColor: 'secondary.main',
        },
      }}
    />
  ))
}

export default StationButtons
