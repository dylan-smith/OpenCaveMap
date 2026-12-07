import { describe, expect, it } from 'vitest'
import type { SegmentSummary } from '../api'
import { segmentDetails, segmentTitle } from './segmentList'

const summary: SegmentSummary = {
  id: 12,
  number: 3,
  name: 'Side passage',
  surveyDate: '2026-11-21',
  stationCount: 4,
  totalLength: 15.504,
  unitSystem: 'metric',
}

describe('segmentTitle', () => {
  it.each([
    ['Side passage', 'Segment 3 · Side passage'],
    [null, 'Segment 3'],
  ])('titles a segment named %s as %s', (name, title) => {
    expect(segmentTitle({ ...summary, name })).toBe(title)
  })
})

describe('segmentDetails', () => {
  it.each([
    [15.504, 'metric', '2026-11-21 · 4 stations · 15.5 m'],
    [30, 'metric', '2026-11-21 · 4 stations · 30 m'],
    [50.86614173228346, 'imperial', '2026-11-21 · 4 stations · 50.9 ft'],
  ] as const)(
    'describes %d in %s as %s',
    (totalLength, unitSystem, details) => {
      expect(segmentDetails({ ...summary, totalLength, unitSystem })).toBe(
        details,
      )
    },
  )
})
