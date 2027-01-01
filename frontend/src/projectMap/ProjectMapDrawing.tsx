import Box from '@mui/material/Box'
import type { Ref } from 'react'
import MapButtons from '../segments/map/MapButtons'
import MapTooltip from '../segments/map/MapTooltip'
import type { SegmentMapHighlight } from '../segments/map/SegmentMap'
import SegmentLines from '../segments/map/SegmentLines'
import PlacingGuideMarks from '../segments/map/PlacingGuideMarks'
import SegmentStations from '../segments/map/SegmentStations'
import type { ConnectedSpots } from './connectedSpots'
import type { LaidOutSegment } from './groupLayout'
import { useSegmentsDrawing } from './segmentsDrawing'
import type {
  ProjectMapPlacing,
  ProjectMapPointerCallbacks,
  ProjectMapView,
} from './segmentsDrawing'
import SpotLabel from './SpotLabel'
import StationButtons from './StationButtons'

// How faint a dimmed segment is drawn.
const dimmedOpacity = 0.25

// The project map's drawing, filling its container: every segment laid out, each drawn as a segment map draws it but
// for its stations, which are over every segment's lines and drawn once at a connected spot, the segments among dimmed
// faint, the station or shot highlights has for a segment's id in the secondary color, each connected spot labelled
// with every station at it, the guide while an unsurveyed line is placed with unsurveyedLinePlacing, in place of the
// tooltip, and the segment map's buttons in its corner (see useSegmentsDrawing). tooltip is shown beside the
// pointer, while there is one (see MapTooltip), and viewRef is given what moves the drawing (see ProjectMapView). It is
// an image named "Project map", with a button over each spot for the keyboard (see StationButtons).
function ProjectMapDrawing({
  laidOut,
  spots,
  dimmed,
  highlights,
  tooltip,
  viewRef,
  unsurveyedLinePlacing,
  ...callbacks
}: ProjectMapPointerCallbacks & {
  laidOut: LaidOutSegment[]
  spots: ConnectedSpots
  dimmed: Set<number>
  highlights: Map<number, SegmentMapHighlight>
  tooltip: string | undefined
  viewRef: Ref<ProjectMapView>
  unsurveyedLinePlacing: ProjectMapPlacing
}) {
  const { boxRef, controls, segments, stations, spotLabels, placing, svg } =
    useSegmentsDrawing(
      laidOut,
      spots,
      dimmed,
      highlights,
      callbacks,
      unsurveyedLinePlacing,
      viewRef,
    )
  return (
    <Box
      ref={boxRef}
      sx={{
        color: 'primary.main',
        lineHeight: 0,
        height: '100%',
        position: 'relative',
        // Clipped, not hidden, so the keyboard's focus on a station past the edge can't scroll the drawing aside.
        overflow: 'clip',
        '& [data-highlighted]': { color: 'secondary.main' },
      }}
    >
      <MapTooltip text={placing?.hidesTooltip ? undefined : tooltip}>
        <svg
          width="100%"
          height="100%"
          role="img"
          aria-label="Project map"
          {...svg}
        >
          {segments.map(({ key, dimmed: faint, ...marks }) => (
            <g
              key={key}
              opacity={faint ? dimmedOpacity : undefined}
              data-testid={faint ? 'project-map-dimmed-segment' : undefined}
            >
              <SegmentLines {...marks} />
            </g>
          ))}
          {segments.map(({ key, dimmed: faint, ...marks }) => (
            <g key={key} opacity={faint ? dimmedOpacity : undefined}>
              <SegmentStations {...marks} />
            </g>
          ))}
          {spotLabels.map(({ key, ...label }) => (
            <SpotLabel key={key} {...label} />
          ))}
          {placing?.guide && (
            <PlacingGuideMarks guide={placing.guide} text={placing.guideText} />
          )}
        </svg>
      </MapTooltip>
      <StationButtons stations={stations} />
      {controls !== null && (
        <MapButtons controls={controls} placing={placing?.button} />
      )}
    </Box>
  )
}

export default ProjectMapDrawing
