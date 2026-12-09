import { describe, expect, it } from 'vitest'
import { recordings } from './fixtures'
import { recordingCells, recordingRowIds } from './recordingRow'

// B03: 2 shots, 15.84 m long and 6.99 m deep, dated 2026-03-06.
const recording = recordings[1]

describe('recordingCells', () => {
  it.each([
    [
      'metric',
      { ...recording },
      { shots: '2', length: '15.84 m', maxDepth: '6.99 m', mark: null },
    ],
    [
      'a project it was imported into',
      { ...recording, alreadyImported: true },
      {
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
      { shots: '2', length: '52 ft', maxDepth: '22.9 ft', mark: null },
    ],
    [
      'metric, at the surface',
      { ...recording, maxDepth: 0 },
      { shots: '2', length: '15.84 m', maxDepth: '0 m', mark: null },
    ],
  ] as const)('shows a recording in %s', (_case, row, cells) => {
    expect(recordingCells(row)).toEqual(cells)
  })
})

describe('recordingRowIds', () => {
  it.each([
    ['a row with no messages', false, undefined],
    ['a row with messages', true, 'form-errors-1'],
  ])('describes %s', (_case, hasErrors, describedBy) => {
    expect(recordingRowIds('form', recording, hasErrors)).toEqual({
      dateId: 'form-date-1',
      errorsId: 'form-errors-1',
      markId: 'form-mark-1',
      describedBy,
    })
  })

  it('describes an already imported row by its mark too', () => {
    expect(
      recordingRowIds('form', { ...recording, alreadyImported: true }, true)
        .describedBy,
    ).toBe('form-mark-1 form-errors-1')
  })
})
