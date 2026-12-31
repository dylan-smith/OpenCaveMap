import type { DraggableLineMarker } from '../segments/map/lineMarkerDrag'
import type { MapGrab } from '../segments/map/mapPress'
import type { DraggableUnsurveyedLine } from '../segments/map/unsurveyedLineDrag'

// Every segment's line markers and unsurveyed lines, for a drag to take, each on or off its shot by the shot's place
// among every segment's instead of along its own segment, as starts gives where each segment's start (see
// wholeDrawing).
export function itemsByPlace(
  segments: {
    lineMarkers: DraggableLineMarker[]
    unsurveyedLines: DraggableUnsurveyedLine[]
  }[],
  starts: number[],
) {
  return {
    lineMarkers: segments.flatMap(({ lineMarkers }, index) =>
      lineMarkers.map((lineMarker) => {
        const { start } = lineMarker
        return {
          ...lineMarker,
          start: { ...start, shot: start.shot + starts[index] },
        }
      }),
    ),
    unsurveyedLines: segments.flatMap(({ unsurveyedLines }, index) =>
      unsurveyedLines.map((unsurveyedLine) => {
        const { line, order } = unsurveyedLine.from
        return {
          ...unsurveyedLine,
          from: { line: { ...line, shot: line.shot + starts[index] }, order },
        }
      }),
    ),
  }
}

// What a press took, with its shot's place as it is now, which can change when the map is read again during a drag. Only
// a drag of an unsurveyed line's far end needs it, as it turns the line where it is. The line stays off its shot
// meanwhile, so that is the one it is drawn off now. unsurveyedLines are as itemsByPlace gives them.
export function regrabbed(
  grab: MapGrab,
  unsurveyedLines: DraggableUnsurveyedLine[],
): MapGrab {
  if (grab.kind !== 'unsurveyedLine' || grab.end !== 'far') {
    return grab
  }
  const drawn = unsurveyedLines.find(({ key }) => key === grab.unsurveyedLine)
  const { line, order } = grab.from
  return drawn
    ? {
        ...grab,
        from: { line: { ...line, shot: drawn.from.line.shot }, order },
      }
    : grab
}
