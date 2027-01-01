import { afterEach, describe, expect, it, vi } from 'vitest'
import type { UnitSystem } from '../projects/api'
import { formatTime, sampleProjectLabel, unitSystemsLabel } from './userColumns'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('formatTime', () => {
  it.each([
    ['America/Phoenix', /\b31\b.*\b7:30/],
    ['Asia/Tokyo', /\b1\b.*\b11:30/],
  ])('shows a time as it is in %s', (timeZone, expected) => {
    vi.stubEnv('TZ', timeZone)

    expect(formatTime('2027-01-01T02:30:00+00:00')).toMatch(expected)
  })
})

describe('unitSystemsLabel', () => {
  it.each<[UnitSystem[], string]>([
    [[], ''],
    [['metric'], 'Metric'],
    [['imperial'], 'Imperial'],
    [['metric', 'imperial'], 'Metric, Imperial'],
    [['imperial', 'metric'], 'Metric, Imperial'],
  ])('shows %j as "%s"', (unitSystems, expected) => {
    expect(unitSystemsLabel(unitSystems)).toBe(expected)
  })
})

describe('sampleProjectLabel', () => {
  it.each([
    [true, 'Kept'],
    [false, 'Deleted'],
  ])('shows having one, %s, as %s', (hasSampleProject, expected) => {
    expect(sampleProjectLabel(hasSampleProject)).toBe(expected)
  })
})
