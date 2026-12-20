import Box from '@mui/material/Box'
import MapButtons from '../segments/map/MapButtons'
import SegmentMarks from '../segments/map/SegmentMarks'
import type { Point } from '../segments/map/stationPositions'
import type { LaidOutSegment } from './groupLayout'
import type { MapStation } from './joinedSegments'
import { useSegmentsDrawing } from './segmentsDrawing'

// The project map's drawing, filling its container: every segment laid out, each drawn as a segment map draws it, with
// the zoom buttons in its corner (see useSegmentsDrawing). It is an image named "Project map".
function ProjectMapDrawing({
  laidOut,
  onStationClick,
}: {
  laidOut: LaidOutSegment[]
  onStationClick: (station: MapStation, at: Point) => void
}) {
  const { boxRef, controls, segments, svg } = useSegmentsDrawing(
    laidOut,
    onStationClick,
  )
  return (
    <Box
      ref={boxRef}
      sx={{
        color: 'primary.main',
        lineHeight: 0,
        height: '100%',
        position: 'relative',
      }}
    >
      <svg
        width="100%"
        height="100%"
        role="img"
        aria-label="Project map"
        {...svg}
      >
        {segments.map(({ key, ...marks }) => (
          <SegmentMarks
            key={key}
            {...marks}
            highlightedStation={null}
            highlightedShot={null}
          />
        ))}
      </svg>
      {controls !== null && <MapButtons controls={controls} />}
    </Box>
  )
}

export default ProjectMapDrawing
