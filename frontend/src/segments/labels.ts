// A label is the segment's number and the row's position, joined by a dot. Stations count from 0 and shots from 1, so
// shot 3.2 runs from station 3.1 to station 3.2. index is the row's place in its list, from 0.
export function stationLabelText(segmentNumber: number, index: number) {
  return `${segmentNumber}.${index}`
}

export function shotLabelText(segmentNumber: number, index: number) {
  return `${segmentNumber}.${index + 1}`
}
