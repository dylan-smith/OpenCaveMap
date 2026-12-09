import { describe, expect, it } from 'vitest'
import type { RecordingSummary } from './api'
import {
  canTick,
  selectAll,
  selectionFor,
  toggleTick,
} from './recordingSelection'
import type { Selection } from './recordingSelection'

function recording(
  position: number,
  date: string | null = '2026-03-06',
  alreadyImported = false,
): RecordingSummary {
  return {
    position,
    name: `B0${position}`,
    date,
    shotCount: 2,
    totalLength: 15.84,
    maxDepth: 6.99,
    unitSystem: 'metric',
    alreadyImported,
  }
}

describe('canTick', () => {
  it.each([
    ['2026-03-06', true],
    [null, false],
  ])('ticks a recording dated %s: %s', (date, tickable) => {
    expect(canTick(recording(0, date))).toBe(tickable)
  })
})

describe('selectAll', () => {
  it.each([
    ['every recording', [recording(0), recording(1)], [0, 1]],
    ['those with a date', [recording(0, null), recording(1)], [1]],
    ['nothing when none has a date', [recording(0, null)], []],
    [
      'those not already imported',
      [recording(0), recording(1, '2026-03-06', true), recording(2)],
      [0, 2],
    ],
    ['nothing from an empty list', [], []],
  ])('picks %s', (_case, recordings, positions) => {
    expect([...selectAll(recordings)]).toEqual(positions)
  })
})

describe('toggleTick', () => {
  it.each([
    ['ticks an unticked row', [0], 2, [0, 2]],
    ['unticks a ticked row', [0, 2], 0, [2]],
  ])('%s', (_case, ticked, position, after) => {
    const before = new Set(ticked)

    expect([...toggleTick(before, position)]).toEqual(after)
    expect([...before]).toEqual(ticked)
  })
})

describe('selectionFor', () => {
  const list = [recording(0), recording(1)]
  const stored: Selection = {
    recordings: list,
    ticked: new Set([1]),
    dates: { 0: '2026-03-07' },
    rowMessages: { 1: ['Distance must be more than zero.'] },
    messages: ["These recordings couldn't be imported."],
  }

  it('keeps what is stored for the same list', () => {
    expect(selectionFor(stored, list)).toBe(stored)
  })

  it('starts blank for another file’s list, though it holds the same recordings', () => {
    const replaced = [recording(0), recording(1)]

    expect(selectionFor(stored, replaced)).toEqual({
      recordings: replaced,
      ticked: new Set(),
      dates: {},
      rowMessages: {},
      messages: [],
    })
  })
})
