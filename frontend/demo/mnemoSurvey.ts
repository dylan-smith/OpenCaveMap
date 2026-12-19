// The Mnemo file the tour imports: a day's survey of three recordings, each a line of twenty or more shots that
// wanders and changes depth as a cave passage does. It is made here, in the device's version 5 format (see
// backend/OpenCaveMap.Api/Mnemo/MnemoFile.cs), because the backend tests' excerpt has a shot or two in each
// recording, which is enough for a test and looks like nothing on video.

type Line = {
  // The three characters the surveyor gave the recording on the device.
  name: string
  startsAt: { hour: number; minute: number }
  shots: number
  // Where the line starts: its depth in metres and its heading in degrees.
  depth: number
  heading: number
  // The depths the passage stays between.
  shallowest: number
  deepest: number
}

const surveyedOn = { year: 2026, month: 12, day: 12 }

const lines: Line[] = [
  {
    name: 'A01',
    startsAt: { hour: 9, minute: 42 },
    shots: 26,
    depth: 4.2,
    heading: 65,
    shallowest: 3,
    deepest: 19,
  },
  {
    name: 'A02',
    startsAt: { hour: 10, minute: 31 },
    shots: 22,
    depth: 14.6,
    heading: 340,
    shallowest: 9,
    deepest: 24,
  },
  {
    name: 'A03',
    startsAt: { hour: 13, minute: 8 },
    shots: 31,
    depth: 11.3,
    heading: 150,
    shallowest: 6,
    deepest: 28,
  },
]

const recordingMarker = [68, 89, 101]
const shotMarker = [57, 67, 77]
const shotEndMarker = [95, 25, 35]
const standardShot = 2
const endOfRecording = 3

// The same numbers on every run, so the video's segments are the same each time it is recorded.
function randomFrom(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 2 ** 32
    return state / 2 ** 32
  }
}

// A 16-bit value as the file holds it: two bytes, the high one first.
const int16 = (value: number) => {
  const rounded = Math.round(value) & 0xffff
  return [rounded >> 8, rounded & 0xff]
}

const tenths = (degrees: number) => int16((((degrees % 360) + 360) % 360) * 10)
const centimetres = (metres: number) => int16(metres * 100)

function recording(line: Line, random: () => number) {
  const between = (low: number, high: number) => low + random() * (high - low)
  const bytes = [
    5,
    ...recordingMarker,
    surveyedOn.year - 2000,
    surveyedOn.month,
    surveyedOn.day,
    line.startsAt.hour,
    line.startsAt.minute,
    ...[...line.name].map((character) => character.charCodeAt(0)),
    0,
  ]

  let { depth, heading } = line
  let seconds = line.startsAt.hour * 3600 + line.startsAt.minute * 60
  // Whether the passage is going down or up, which it keeps doing for a few shots at a time.
  let slope = 1
  for (let shot = 0; shot < line.shots; shot++) {
    // Mostly a gentle wander, with a sharper bend now and then where the passage turns.
    heading += random() < 0.2 ? between(-55, 55) : between(-14, 14)
    const length = between(4.5, 17.5)
    if (random() < 0.25) slope = -slope
    if (depth > line.deepest - 2) slope = -1
    if (depth < line.shallowest + 2) slope = 1
    const depthOut = depth + slope * between(0.1, 0.16) * length
    seconds += Math.round(between(45, 110))
    bytes.push(
      ...shotMarker,
      standardShot,
      // The device reads the heading at each end of the shot, and the two never quite agree.
      ...tenths(heading + between(-1.5, 1.5)),
      ...tenths(heading + between(-1.5, 1.5)),
      ...centimetres(length),
      ...centimetres(depth + between(-0.04, 0.04)),
      ...centimetres(depthOut + between(-0.04, 0.04)),
      // Pitch in and out, left, right, up and down, which the app doesn't read, and the water's temperature.
      ...Array<number>(12).fill(0),
      ...int16(between(244, 248)),
      Math.floor(seconds / 3600),
      Math.floor(seconds / 60) % 60,
      seconds % 60,
      0,
      ...shotEndMarker,
    )
    depth = depthOut
  }

  bytes.push(
    ...shotMarker,
    endOfRecording,
    ...Array<number>(28).fill(0),
    ...shotEndMarker,
  )
  return bytes
}

// The file as the device writes it: each byte as a signed number, with semicolons between.
export function mnemoSurvey() {
  const random = randomFrom(20261212)
  const text = lines
    .flatMap((line) => recording(line, random))
    .map((byte) => (byte > 127 ? byte - 256 : byte))
    .join(';')
  return {
    name: 'cenote-azul.dmp',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(text, 'ascii'),
  }
}
