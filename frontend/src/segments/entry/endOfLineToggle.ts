// The one item a station's menu holds for end of line: it marks a station as an end of line, and unmarks one that is.
// It gives the item's wording and the value choosing it sets.
export function endOfLineToggle(endOfLine: boolean): {
  text: string
  endOfLine: boolean
} {
  return endOfLine
    ? { text: 'Unmark as end of line', endOfLine: false }
    : { text: 'Mark as end of line', endOfLine: true }
}
