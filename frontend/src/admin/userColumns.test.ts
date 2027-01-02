import { afterEach, describe, expect, it, vi } from 'vitest'
import type { UnitSystem } from '../projects/api'
import {
  connectionsLabel,
  formatDate,
  formatTimeOfDay,
  sampleProjectLabel,
  unitSystemsLabel,
} from './userColumns'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('formatDate and formatTimeOfDay', () => {
  it.each([
    ['America/Phoenix', /\b31\b/, /\b7:30/],
    ['Asia/Tokyo', /\b1\b/, /\b11:30/],
  ])('show a time as it is in %s', (timeZone, date, timeOfDay) => {
    vi.stubEnv('TZ', timeZone)

    expect(formatDate('2027-01-01T02:30:00+00:00')).toMatch(date)
    expect(formatTimeOfDay('2027-01-01T02:30:00+00:00')).toMatch(timeOfDay)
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
    [true, 'Sample kept'],
    [false, 'Sample deleted'],
  ])('shows having one, %s, as %s', (hasSampleProject, expected) => {
    expect(sampleProjectLabel(hasSampleProject)).toBe(expected)
  })
})

describe('connectionsLabel', () => {
  it.each([
    [0, '0 connections'],
    [1, '1 connection'],
    [2, '2 connections'],
  ])('shows %i as "%s"', (connections, expected) => {
    expect(connectionsLabel(connections)).toBe(expected)
  })
})
