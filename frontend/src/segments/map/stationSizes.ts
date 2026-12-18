// The sizes a segment map draws a station at, in the drawing's units: the radius of its dot, and of the dot when it is
// highlighted, which is drawn larger as well as in another color, so it doesn't rely on color.
export const stationRadius = 5
export const highlightedStationRadius = 9

// A station in open water has a light-blue disc behind its dot, larger than a highlighted dot, so it differs in size
// and shape as well as color.
export const openWaterRadius = stationRadius * 3
