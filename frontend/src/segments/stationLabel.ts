// A station's number is its segment's number and its position along the segment, joined by a dot, counting from 0, and
// its label is the word Station and that number, such as "Station 3.0".
export function stationNumberAt(segmentNumber: number, position: number) {
  return `${segmentNumber}.${position}`
}

export function stationLabelAt(segmentNumber: number, position: number) {
  return stationLabelOf(stationNumberAt(segmentNumber, position))
}

// The label of a station, or of several stations at one point, given their numbers as one text: the word Station and
// that text.
export function stationLabelOf(stationNumbers: string) {
  return `Station ${stationNumbers}`
}
