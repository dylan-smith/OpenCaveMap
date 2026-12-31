import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { expectDenseLines, wideScreen } from '../segments/fixtures'
import { stations } from '../segments/map/fixtures'
import { jsonResponse } from '../test/mockFetch'
import type { ProjectMap } from './api'
import { groupOf, mapSegment, mapStation } from './fixtures'
import { openProjectMap, signedInForEachTest } from './projectMapPageTesting'

vi.mock('../telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

signedInForEachTest()

// A project in feet whose segment 1, with a survey date, name and notes, isn't in its first group's first place, with
// segment 3 connected to segment 1 and segment 2 apart. Its depths and distances in metres are 10, and its readings
// are not.
function projectInFeet(): ProjectMap {
  const main = mapSegment(12, 1, [
    {
      ...mapStation(121, 0, 0),
      depthReading: 32.808398950131235,
      note: 'Tie-off',
      openWater: true,
      stationType: 'endOfLine',
    },
    { ...mapStation(122, 10, 0), depthReading: 40 },
  ])
  const [shot] = main.shots
  return {
    unitSystem: 'imperial',
    groups: [
      {
        segments: [
          {
            ...main,
            surveyDate: '2026-11-21',
            name: 'Main line',
            note: 'Silty',
            shots: [
              {
                ...shot,
                distanceReading: 41.2,
                azimuth: 45,
                type: 'jump',
                note: 'Restriction',
              },
            ],
          },
          mapSegment(10, 3, [mapStation(101, 0, 0)]),
        ],
      },
      groupOf(
        mapSegment(11, 2, [{ ...mapStation(111, 0, 0), depthReading: 7 }]),
      ),
    ],
    connections: [{ id: 501, stationId: 101, otherStationId: 121 }],
  }
}

const selector = () => screen.getByRole('combobox', { name: 'Segment' })

describe("the project map page's list of readings", () => {
  it("lists the lowest-numbered segment's readings in the project's unit system, under its survey date, name and note, with nothing to edit or save", async () => {
    await openProjectMap(async () => jsonResponse(projectInFeet()))

    expect(selector()).toHaveTextContent('Segment 1 · Main line')
    expect(screen.getByText('2026-11-21 · Main line')).toBeInTheDocument()
    expect(screen.getByText('Segment note: Silty')).toBeInTheDocument()
    expectDenseLines([
      ['Station 1.0', '32.8 ft', '', 'Open water\nEnd of line\nTie-off'],
      ['Shot 1.1', '41.2 ft', '45°', 'Jump shot\nRestriction'],
      ['Station 1.1', '40 ft', '', ''],
    ])
    expect(screen.queryByText('Click to edit')).toBeNull()
    expect(screen.queryByRole('group', { name: 'Edit readings' })).toBeNull()
    expect(screen.queryByRole('button', { name: /save|delete/i })).toBeNull()
  })

  it('offers every segment in number order, and lists the one chosen without moving the drawing', async () => {
    const user = userEvent.setup()
    await openProjectMap(async () => jsonResponse(projectInFeet()))
    const drawn = stations()

    await user.click(selector())
    expect(
      screen.getAllByRole('option').map((option) => option.textContent),
    ).toEqual(['Segment 1 · Main line', 'Segment 2', 'Segment 3'])
    await user.click(screen.getByRole('option', { name: 'Segment 2' }))

    expect(selector()).toHaveTextContent('Segment 2')
    expect(screen.getByText('No survey date')).toBeInTheDocument()
    expectDenseLines([['Station 2.0', '7 ft', '', '']])
    expect(stations()).toEqual(drawn)
  })

  it('closes the open selector when the screen narrows to a phone’s width, where there is no list', async () => {
    const user = userEvent.setup()
    const width = wideScreen()
    await openProjectMap(async () => jsonResponse(projectInFeet()))
    await user.click(selector())
    expect(screen.getAllByRole('option')).toHaveLength(3)

    width.resize(599)

    expect(screen.queryByRole('option')).toBeNull()
    expect(screen.getByRole('img', { name: 'Project map' })).toBeVisible()
    expect(
      screen.queryByRole('group', { name: 'Readings of segment 1' }),
    ).toBeNull()
  })
})
