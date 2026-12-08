import { describe, expect, it } from 'vitest'
import type { RecordingSummary } from './api'
import { recordingCells } from './recordingList'

const recording: RecordingSummary = {
  position: 1,
  name: 'B03',
  date: '2026-03-06',
  shotCount: 2,
  totalLength: 15.84,
  maxDepth: 6.99,
  unitSystem: 'metric',
  alreadyImported: false,
}

describe('recordingCells', () => {
  it.each([
    [
      'metric',
      { ...recording },
      {
        date: '2026-03-06',
        shots: '2',
        length: '15.84 m',
        maxDepth: '6.99 m',
        mark: null,
      },
    ],
    [
      'a project it was imported into',
      { ...recording, alreadyImported: true },
      {
        date: '2026-03-06',
        shots: '2',
        length: '15.84 m',
        maxDepth: '6.99 m',
        mark: 'Already imported',
      },
    ],
    [
      'imperial',
      {
        ...recording,
        totalLength: 51.96850393700787,
        maxDepth: 22.93307086614173,
        unitSystem: 'imperial',
      },
      {
        date: '2026-03-06',
        shots: '2',
        length: '52 ft',
        maxDepth: '22.9 ft',
        mark: null,
      },
    ],
    [
      'an unset clock',
      { ...recording, date: null, maxDepth: 0 },
      {
        date: 'Needs a survey date',
        shots: '2',
        length: '15.84 m',
        maxDepth: '0 m',
        mark: null,
      },
    ],
  ] as const)('shows a recording in %s', (_case, row, cells) => {
    expect(recordingCells(row)).toEqual(cells)
  })
})
