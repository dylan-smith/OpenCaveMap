import type { UnitSystem } from '../../projects/api'
import type { PlacingGuide } from '../map/placingSteps'
import { degreesText, offsetText } from './unsurveyedLineWording'

// What the guide says beside the pointer while an unsurveyed line is placed on the segment map (see PlacingGuide), in
// the draft's unit system. Choosing the start, how far the pointer is from the surveyed line, rounded as a distance is
// shown, such as "3.25 m". Aiming, the direction from the start to the pointer in whole degrees, such as "45°", and
// nothing while the pointer is off the drawing or on the start.
export function placingGuideText(guide: PlacingGuide, unitSystem: UnitSystem) {
  if (guide.step === 'start') {
    return offsetText(guide.offsetDistance, unitSystem)
  }
  return guide.aim ? degreesText(guide.aim.direction) : ''
}
