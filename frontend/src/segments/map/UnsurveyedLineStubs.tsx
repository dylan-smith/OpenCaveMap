import { useId } from 'react'
import type { UnsurveyedLinePlace } from './unsurveyedLinePlace'

const stubWidth = 2.5

// The unsurveyed lines on a segment map, each a dotted stub from its start, fading to nothing at its far end, so it
// reads as a line that goes on and was not surveyed. Dots, not a jump shot's dashes, so the two can't be confused.
// Nothing is drawn between a start and the shot it is off.
function UnsurveyedLineStubs({
  lines,
}: {
  lines: (UnsurveyedLinePlace & { key: string })[]
}) {
  // An SVG reference names its target by id, so each fade needs one of its own, made only of the characters an id in
  // a url() may have.
  const prefix = `unsurveyed-${useId().replace(/[^\w-]/g, '')}`
  return lines.map(({ key, start, end }, index) => (
    <g key={key}>
      <defs>
        <linearGradient
          id={`${prefix}-${index}`}
          gradientUnits="userSpaceOnUse"
          x1={start.x}
          y1={start.y}
          x2={end.x}
          y2={end.y}
        >
          <stop offset={0} stopColor="currentColor" stopOpacity={1} />
          <stop offset={1} stopColor="currentColor" stopOpacity={0} />
        </linearGradient>
      </defs>
      <line
        data-testid="segment-map-unsurveyed-line"
        x1={start.x}
        y1={start.y}
        x2={end.x}
        y2={end.y}
        stroke={`url(#${prefix}-${index})`}
        strokeWidth={stubWidth}
        strokeDasharray={`0 ${stubWidth * 2}`}
        strokeLinecap="round"
      />
    </g>
  ))
}

export default UnsurveyedLineStubs
