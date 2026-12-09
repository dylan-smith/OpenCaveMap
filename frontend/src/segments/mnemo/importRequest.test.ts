import { describe, expect, it } from 'vitest'
import type { RecordingSummary } from './api'
import {
  importChoices,
  importMessages,
  incompleteDateMessages,
} from './importRequest'

function recording(
  position: number,
  date: string | null = `2026-03-0${position + 1}`,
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

const recordings = [recording(0), recording(1), recording(2, null)]

describe('importChoices', () => {
  it.each([
    ['nothing when nothing is ticked', [], []],
    [
      'the ticked rows in file order, with their dates',
      [1, 0],
      [
        { position: 0, surveyDate: '2026-03-01' },
        { position: 1, surveyDate: '2026-03-02' },
      ],
    ],
    [
      'a row without a date with no survey date',
      [0, 2],
      [
        { position: 0, surveyDate: '2026-03-01' },
        { position: 2, surveyDate: null },
      ],
    ],
  ])('sends %s', (_case, ticked, choices) => {
    expect(importChoices(recordings, new Set(ticked))).toEqual(choices)
  })
})

describe('incompleteDateMessages', () => {
  const message =
    'Survey date must have a day, month and year, or be left blank.'

  it.each([
    ['nothing when no date is partly typed', [0, 2], [], null],
    ['nothing when the partly typed date’s row is unticked', [0], [2], null],
    [
      'a message on each ticked row with a partly typed date',
      [0, 1, 2],
      [0, 2],
      { 0: [message], 2: [message] },
    ],
  ])('gives %s', (_case, ticked, incomplete, rows) => {
    expect(incompleteDateMessages(new Set(ticked), incomplete)).toEqual(rows)
  })
})

describe('importMessages', () => {
  // The choices sent were rows 0 and 2, in that order, so choice 1 is the row at position 2.
  const sent = [
    { position: 0, surveyDate: '2026-03-01' },
    { position: 2, surveyDate: '2026-03-03' },
  ]

  it.each([
    ['no messages', {}, {}, []],
    [
      'a choice’s message on its row',
      {
        'recordings[1].position': ['This recording is chosen more than once.'],
      },
      { 2: ['This recording is chosen more than once.'] },
      [],
    ],
    [
      'every message about a choice’s readings on its row',
      {
        'recordings[0].shots[1].distance': ['Distance must be more than zero.'],
        'recordings[0].stations[0].depth': ['Depth must be 0 or more.'],
      },
      {
        0: ['Distance must be more than zero.', 'Depth must be 0 or more.'],
      },
      [],
    ],
    [
      'a message about the import as a whole apart',
      {
        recordings: ['Choose at least one recording to import.'],
        file: ["This file can't be read."],
      },
      {},
      ['Choose at least one recording to import.', "This file can't be read."],
    ],
    [
      'a message about a choice that wasn’t sent apart',
      {
        'recordings[5].position': [
          'This file has no recording at this position.',
        ],
      },
      {},
      ['This file has no recording at this position.'],
    ],
  ])('puts %s', (_case, errors, rows, other) => {
    expect(importMessages(errors, sent)).toEqual({ rows, other })
  })
})
