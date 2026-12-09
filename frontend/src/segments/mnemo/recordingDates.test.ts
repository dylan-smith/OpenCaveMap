import { describe, expect, it } from 'vitest'
import type { RecordingSummary } from './api'
import { datedRecordings, editDate } from './recordingDates'

function recording(
  position: number,
  date: string | null = '2026-03-06',
): RecordingSummary {
  return {
    position,
    name: `B0${position}`,
    date,
    shotCount: 2,
    totalLength: 15.84,
    maxDepth: 6.99,
    unitSystem: 'metric',
    alreadyImported: false,
  }
}

describe('datedRecordings', () => {
  it.each([
    ['keeps the device’s date when not edited', '2026-03-06', {}, '2026-03-06'],
    ['keeps a blank date when not edited', null, {}, null],
    [
      'gives a blank date the one typed',
      null,
      { 0: '2026-11-20' },
      '2026-11-20',
    ],
    [
      'replaces the device’s date with the one typed',
      '2026-03-06',
      { 0: '2026-03-07' },
      '2026-03-07',
    ],
    ['blanks a date that was cleared', '2026-03-06', { 0: '' }, null],
    ['ignores another row’s edit', '2026-03-06', { 1: '' }, '2026-03-06'],
  ])('%s', (_case, date, dates: Record<number, string>, after) => {
    const [edited] = datedRecordings([recording(0, date)], dates)

    expect(edited).toEqual(recording(0, after))
  })
})

describe('editDate', () => {
  it.each([
    [
      'keeps a ticked row ticked when its date changes',
      [0, 1],
      '2026-03-07',
      [0, 1],
    ],
    ['unticks a ticked row whose date is cleared', [0, 1], '', [1]],
    [
      'leaves an unticked row unticked when it gets a date',
      [1],
      '2026-03-07',
      [1],
    ],
  ])('%s', (_case, ticked, value, after) => {
    const before = new Set(ticked)

    const next = editDate(
      { ticked: before, dates: { 1: '2026-01-02' } },
      0,
      value,
    )

    expect([...next.ticked]).toEqual(after)
    expect(next.dates).toEqual({ 0: value, 1: '2026-01-02' })
    expect([...before]).toEqual(ticked)
  })
})
