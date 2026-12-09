import { describe, expect, it } from 'vitest'
import type { RecordingSummary } from './api'
import {
  datedRecordings,
  datePositionAttribute,
  editDate,
  incompleteDatePositions,
} from './recordingDates'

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

describe('incompleteDatePositions', () => {
  // A list whose rows' date fields are marked with positions 4, 5 and 6. jsdom's date field can't be partly typed, so
  // each says what badInput says.
  function list(badInputs: boolean[]) {
    const element = document.createElement('div')
    badInputs.forEach((badInput, index) => {
      const field = document.createElement('input')
      field.type = 'date'
      field.setAttribute(datePositionAttribute, String(index + 4))
      Object.defineProperty(field, 'validity', { value: { badInput } })
      element.append(field)
    })
    return element
  }

  it.each([
    ['no row when none is partly typed', [false, false], []],
    [
      'each row whose field says it is partly typed',
      [true, false, true],
      [4, 6],
    ],
  ])('gives %s', (_case, badInputs, positions) => {
    expect(incompleteDatePositions(list(badInputs))).toEqual(positions)
  })

  it('gives no row before the list is on the page', () => {
    expect(incompleteDatePositions(null)).toEqual([])
  })
})

describe('editDate', () => {
  it.each([
    ['keeps a date typed', '2026-03-07'],
    ['keeps a date cleared', ''],
  ])('%s, and the other rows’ dates', (_case, value) => {
    const before = { 1: '2026-01-02' }

    expect(editDate(before, 0, value)).toEqual({ 0: value, 1: '2026-01-02' })
    expect(before).toEqual({ 1: '2026-01-02' })
  })
})
