import type { PlacingGuide } from './placingSteps'
import type { Point } from './stationPositions'
import UnsurveyedLineStubs from './UnsurveyedLineStubs'

// How far up and to the right of the pointer the guide's text sits, in the drawing's units, so a finger doesn't hide it.
const textOffset = 14

function GuideText({ pointer, text }: { pointer: Point; text: string }) {
  return (
    <text
      data-testid="segment-map-placing-text"
      x={pointer.x + textOffset}
      y={pointer.y - textOffset}
      fontSize={13}
      fontFamily="inherit"
      fill="currentColor"
      // A white edge keeps the text readable over the lines under it.
      stroke="white"
      strokeWidth={3}
      paintOrder="stroke"
    >
      {text}
    </text>
  )
}

// What placing an unsurveyed line shows on the segment map (see PlacingGuide). Choosing the start: a ring on the point
// of the surveyed line nearest the pointer, a thin line from it to the pointer, and text beside the pointer. Aiming: a
// dot on the start and, with the pointer off the start, a stub towards the pointer drawn as a placed one is, and text
// beside it. text is what the guide says, and '' for nothing.
function PlacingGuideMarks({
  guide,
  text,
}: {
  guide: PlacingGuide
  text: string
}) {
  if (guide.step === 'start') {
    const { nearest, pointer } = guide
    return (
      <g data-testid="segment-map-placing-guide">
        <line
          x1={nearest.x}
          y1={nearest.y}
          x2={pointer.x}
          y2={pointer.y}
          stroke="currentColor"
          strokeWidth={1}
        />
        <circle
          cx={nearest.x}
          cy={nearest.y}
          r={4}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
        />
        {text !== '' && <GuideText pointer={pointer} text={text} />}
      </g>
    )
  }
  const { start, aim } = guide
  return (
    <g data-testid="segment-map-placing-guide">
      {aim && (
        <UnsurveyedLineStubs
          lines={[{ key: 'placing', start, end: aim.end }]}
        />
      )}
      <circle cx={start.x} cy={start.y} r={3} fill="currentColor" />
      {aim && text !== '' && <GuideText pointer={aim.pointer} text={text} />}
    </g>
  )
}

export default PlacingGuideMarks
