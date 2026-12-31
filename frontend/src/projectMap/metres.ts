import type { UnitSystem } from '../projects/api'

const metresPerFoot = 0.3048

// A length of the project map, which is in metres whatever the project's unit system, in the project's, unrounded, for
// the lengths the API sends no reading of.
export function fromMetres(metres: number, unitSystem: UnitSystem) {
  return unitSystem === 'imperial' ? metres / metresPerFoot : metres
}
