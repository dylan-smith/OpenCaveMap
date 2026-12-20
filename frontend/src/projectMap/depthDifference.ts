import type { UnitSystem } from '../projects/api'
import { lengthUnit, roundLength } from '../segments/readings'
import type { ChosenConnection } from './connectingSteps'
import type { SegmentStation } from './segmentStation'

// The project map's depths are in metres whatever the project's unit system, so the question converts the difference
// itself to show it in feet.
const metresPerFoot = 0.3048

function depth({ segment, station }: SegmentStation) {
  return segment.stations[station].depth
}

// How far apart the depths of a chosen connection's stations are, in metres, rounded to the micrometre that depths are
// stored to, so that 10.1 m and 11.1 m differ by exactly 1 m.
function depthDifference({ from, to }: ChosenConnection) {
  return Math.round(Math.abs(depth(from) - depth(to)) * 1e6) / 1e6
}

// Whether to ask before connecting the stations: when their depths differ by more than 1 m, which may mean the
// connection was made at the wrong station. This rule is the frontend's, by choice: the API connects any two stations.
export function asksAboutDepths(connection: ChosenConnection) {
  return depthDifference(connection) > 1
}

// What the question says, with the difference in the project's unit system, rounded as a depth is shown, such as
// "These stations' depths differ by 1.4 m.".
export function depthDifferenceText(
  connection: ChosenConnection,
  unitSystem: UnitSystem,
) {
  const metres = depthDifference(connection)
  const difference = unitSystem === 'imperial' ? metres / metresPerFoot : metres
  return `These stations' depths differ by ${roundLength(difference, unitSystem)} ${lengthUnit(unitSystem)}.`
}
