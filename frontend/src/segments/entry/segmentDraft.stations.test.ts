import { describe, expect, it } from 'vitest'
import { draftSegment, outline } from './fixtures'
import {
  appendShotAndStation,
  changeShot,
  changeShotType,
  focusAfterRemoving,
  insertStationAfter,
  newShot,
  newStation,
  removeStationAt,
  rowField,
  shotRemovedWith,
  toDraft,
} from './segmentDraft'
import type { Draft } from './segmentDraft'

describe('inserting and removing stations', () => {
  it.each([
    [0, ['S0', 'new', 'S1', 'S2'], ['new', 'A*', 'B']],
    [1, ['S0', 'S1', 'new', 'S2'], ['A', 'new', 'B*']],
    [2, ['S0', 'S1', 'S2', 'new'], ['A', 'B', 'new']],
  ])(
    'inserts after station %d, flagging the shot that now leaves the new station',
    (index, stations, shots) => {
      const draft = toDraft(draftSegment())

      const inserted = insertStationAfter(
        draft,
        index,
        { ...newStation(), note: 'new' },
        { ...newShot(), note: 'new' },
      )

      expect(outline(inserted)).toEqual({ stations, shots })
    },
  )

  it.each([
    [0, ['S1', 'S2'], ['B'], 'A'],
    [1, ['S0', 'S2'], ['B*'], 'A'],
    [2, ['S0', 'S1'], ['A'], 'B'],
  ])(
    'removes station %d with its shot, flagging the shot that now leaves the station before it',
    (index, stations, shots, removedShot) => {
      const draft = toDraft(draftSegment())

      expect(shotRemovedWith(draft, index)?.note).toBe(removedShot)
      expect(outline(removeStationAt(draft, index))).toEqual({
        stations,
        shots,
      })
    },
  )

  it.each([
    [0, 1],
    [1, 0],
    [2, 1],
  ])(
    'after removing station %d, moves to the depth of the station that was %d',
    (index, focused) => {
      const draft = toDraft(draftSegment())

      expect(focusAfterRemoving(draft, index)).toBe(
        rowField(draft.stations[focused].key, 'depth'),
      )
    },
  )

  // Saved shot A is a jump shot and B a permanent shot. A new shot is a permanent shot wherever it goes, even where
  // it splits the jump shot A, and every other shot keeps its own type.
  it.each([
    [
      'inserting after station 0',
      (draft: Draft) => insertStationAfter(draft, 0, newStation(), newShot()),
      ['permanent', 'jump', 'permanent'],
    ],
    [
      'inserting after station 2',
      (draft: Draft) => insertStationAfter(draft, 2, newStation(), newShot()),
      ['jump', 'permanent', 'permanent'],
    ],
    [
      'appending',
      (draft: Draft) => appendShotAndStation(draft, newStation(), newShot()),
      ['jump', 'permanent', 'permanent'],
    ],
    [
      'removing station 1',
      (draft: Draft) => removeStationAt(draft, 1),
      ['permanent'],
    ],
    [
      'removing station 2',
      (draft: Draft) => removeStationAt(draft, 2),
      ['jump'],
    ],
  ])('gives the shots these types after %s', (_, change, types) => {
    const changed = change(toDraft(draftSegment()))

    expect(changed.shots.map((shot) => shot.type)).toEqual(types)
  })

  // Saved station 3.1 is in open water and 3.2 is an end of line, each station's marks given here as [open water,
  // station type]. A new station is neither, wherever it goes, and a station removed takes its marks with it.
  it.each([
    [
      'inserting after station 0',
      (draft: Draft) => insertStationAfter(draft, 0, newStation(), newShot()),
      [
        [false, 'none'],
        [false, 'none'],
        [true, 'none'],
        [false, 'endOfLine'],
      ],
    ],
    [
      'inserting after station 1',
      (draft: Draft) => insertStationAfter(draft, 1, newStation(), newShot()),
      [
        [false, 'none'],
        [true, 'none'],
        [false, 'none'],
        [false, 'endOfLine'],
      ],
    ],
    [
      'appending',
      (draft: Draft) => appendShotAndStation(draft, newStation(), newShot()),
      [
        [false, 'none'],
        [true, 'none'],
        [false, 'endOfLine'],
        [false, 'none'],
      ],
    ],
    [
      'removing station 1',
      (draft: Draft) => removeStationAt(draft, 1),
      [
        [false, 'none'],
        [false, 'endOfLine'],
      ],
    ],
    [
      'removing station 2',
      (draft: Draft) => removeStationAt(draft, 2),
      [
        [false, 'none'],
        [true, 'none'],
      ],
    ],
  ])('gives the stations these marks after %s', (_, change, marks) => {
    const changed = change(toDraft(draftSegment()))

    expect(
      changed.stations.map(({ openWater, stationType }) => [
        openWater,
        stationType,
      ]),
    ).toEqual(marks)
  })

  // Each shot's line markers by their notes. They are held on the shot's row, so they go where it goes, stay on it when
  // it is flagged, and go only with it. Its unsurveyed lines are held the same way, and are checked beside them.
  it.each([
    [
      'inserting after station 0',
      (draft: Draft) => insertStationAfter(draft, 0, newStation(), newShot()),
      [[], [], ['Exit']],
    ],
    [
      'inserting after station 1',
      (draft: Draft) => insertStationAfter(draft, 1, newStation(), newShot()),
      [[], [], ['Exit']],
    ],
    [
      'removing station 1',
      (draft: Draft) => removeStationAt(draft, 1),
      [['Exit']],
    ],
    ['removing station 2', (draft: Draft) => removeStationAt(draft, 2), [[]]],
    [
      'marking shot 3.2 as a jump shot',
      (draft: Draft) => changeShotType(draft, draft.shots[1].key, 'jump'),
      [[], ['Exit']],
    ],
    [
      'clearing shot 3.2’s distance and azimuth',
      (draft: Draft) =>
        changeShot(draft, draft.shots[1].key, { distance: '', azimuth: '' }),
      [[], ['Exit']],
    ],
  ])(
    "keeps each shot's line markers and unsurveyed lines on it after %s",
    (_, change, notes) => {
      const segment = draftSegment()
      segment.shots[1].unsurveyedLines = [
        {
          id: 401,
          position: 0.25,
          offsetDistance: 3,
          offsetDirection: 90,
          direction: 45,
          note: 'Exit',
        },
      ]
      const draft = toDraft(segment)
      const unsurveyedLine = draft.shots[1].unsurveyedLines[0]

      const changed = change(draft)

      expect(
        changed.shots.map((shot) => shot.lineMarkers.map(({ note }) => note)),
      ).toEqual(notes)
      // Unchanged, so at the same fraction along the shot's new course, with the same distance and directions.
      expect(changed.shots.map((shot) => shot.unsurveyedLines)).toEqual(
        notes.map((onShot) => (onShot.length === 0 ? [] : [unsurveyedLine])),
      )
    },
  )

  it('appends a shot and station at the end', () => {
    const draft = toDraft(draftSegment())

    const appended = appendShotAndStation(
      draft,
      { ...newStation(), note: 'new' },
      { ...newShot(), note: 'new' },
    )

    expect(outline(appended)).toEqual({
      stations: ['S0', 'S1', 'S2', 'new'],
      shots: ['A', 'B', 'new'],
    })
  })
})
