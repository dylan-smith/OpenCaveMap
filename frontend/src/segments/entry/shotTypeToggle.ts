import type { ShotType } from '../api'

// The one item a shot's menu holds for its type: it marks a permanent shot as a jump shot, and a jump shot as a
// permanent shot. It gives the item's wording and the type choosing it sets.
export function shotTypeToggle(type: ShotType): {
  label: string
  type: ShotType
} {
  return type === 'jump'
    ? { label: 'Mark as permanent shot', type: 'permanent' }
    : { label: 'Mark as jump shot', type: 'jump' }
}
