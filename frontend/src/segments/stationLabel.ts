// A station's number is its segment's number and its position along the segment, joined by a dot, counting from 0, and
// its label is the word Station and that number, such as "Station 3.0".
export function stationNumberAt(segmentNumber: number, position: number) {
  return `${segmentNumber}.${position}`
}

export function stationLabelAt(segmentNumber: number, position: number) {
  return stationLabelOf(stationNumberAt(segmentNumber, position))
}

// The label of a station given its number, or of several stations at one point given their numbers together, such as
// "Station 1.4 / 2.0".
export function stationLabelOf(number: string) {
  return `Station ${number}`
}
