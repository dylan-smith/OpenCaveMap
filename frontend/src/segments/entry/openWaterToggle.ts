// The one item a station's menu holds for open water: it marks a station as in open water, and unmarks one that is. It
// gives the item's wording and the value choosing it sets.
export function openWaterToggle(openWater: boolean): {
  text: string
  openWater: boolean
} {
  return openWater
    ? { text: 'Unmark as open water', openWater: false }
    : { text: 'Mark as open water', openWater: true }
}
