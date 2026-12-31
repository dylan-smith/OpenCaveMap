import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { project } from '../segments/fixtures'
import { highlightedRows, row } from '../segments/entry/fixtures'
import {
  arrowAt,
  highlightedIn,
  shotMiddle,
  stationAt,
  unsurveyedLineMiddle,
} from '../segments/map/fixtures'
import { jsonResponse } from '../test/mockFetch'
import {
  connectedProjectMap,
  projectMap,
  station11,
  station12,
  station21,
  station30,
} from './fixtures'
import {
  choose,
  drawing,
  openProjectMap,
  pressStation,
  signedInForEachTest,
} from './projectMapPageTesting'

vi.mock('../telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

signedInForEachTest()

// Segment 1, whose station 1.1 is one spot with segment 2's station 2.0, and segment 3 apart.
const openApart = () =>
  openProjectMap(async () => jsonResponse(connectedProjectMap().apart))

const selector = () => screen.getByRole('combobox', { name: 'Segment' })

describe('project map page, hover', () => {
  it('highlights on the drawing the shot or station of the row the pointer is over, a connected one at every station of its spot', async () => {
    const user = userEvent.setup()
    await openApart()

    await user.hover(row('Shot 1.2'))
    expect(highlightedRows()).toEqual(['Shot 1.2'])
    expect(highlightedIn(drawing())).toEqual({
      stations: [],
      shots: [1],
      shotEnds: 2,
    })

    await user.hover(row('Station 1.1'))
    // Stations 1.1 and 2.0.
    expect(highlightedIn(drawing()).stations).toEqual([station11, 3])
    // The tooltip is the drawing's alone.
    expect(screen.queryByText(/^Station 1\.1 ·/)).toBeNull()

    await user.unhover(row('Station 1.1'))
    expect(highlightedRows()).toEqual([])
    expect(highlightedIn(drawing()).stations).toEqual([])
  })

  it('lists the segment of what the pointer is over on the drawing, with its row highlighted and a tooltip, and stays on it once the pointer leaves', async () => {
    const user = userEvent.setup()
    await openApart()

    await user.pointer({ target: drawing(), coords: stationAt(station30) })
    expect(selector()).toHaveTextContent('Segment 3')
    expect(highlightedRows()).toEqual(['Station 3.0'])
    expect(highlightedIn(drawing()).stations).toEqual([station30])
    expect(screen.getByText(/^Station 3\.0 ·/)).toBeVisible()

    // Segment 2's one shot, after segment 1's two.
    await user.pointer({ target: drawing(), coords: shotMiddle(2) })
    expect(selector()).toHaveTextContent('Segment 2')
    expect(highlightedRows()).toEqual(['Shot 2.1'])
    expect(screen.getByText(/^Shot 2\.1 ·/)).toBeVisible()

    await user.unhover(drawing())
    await waitFor(() => expect(screen.queryByText(/^Shot 2\.1 ·/)).toBeNull())
    expect(highlightedRows()).toEqual([])
    expect(selector()).toHaveTextContent('Segment 2')
  })

  it('keeps the selected segment at a connected spot it has a station at, with a line in the tooltip for each station', async () => {
    const user = userEvent.setup()
    await openApart()

    await user.pointer({ target: drawing(), coords: stationAt(station21) })
    await user.pointer({ target: drawing(), coords: stationAt(station11) })

    expect(selector()).toHaveTextContent('Segment 2')
    expect(highlightedRows()).toEqual(['Station 2.0'])
    expect(screen.getByText(/^Station 1\.1 ·/).textContent).toMatch(
      /\nStation 2\.0 ·/,
    )
  })

  it('highlights the shot’s row of the line marker or unsurveyed line the pointer is over, and words it in the tooltip', async () => {
    const user = userEvent.setup()
    await openProjectMap(async () => jsonResponse(projectMap()))

    await user.pointer({ target: drawing(), coords: arrowAt() })
    expect(highlightedRows()).toEqual(['Shot 1.2'])
    expect(screen.getByText(/^White arrow ·/)).toBeVisible()

    await user.pointer({ target: drawing(), coords: unsurveyedLineMiddle() })
    expect(highlightedRows()).toEqual(['Shot 1.1'])
    expect(screen.getByText(/^Unsurveyed line ·/)).toBeVisible()
  })

  it('scrolls the list to the row of what the pointer is over, on a segment it switches to', async () => {
    const user = userEvent.setup()
    await openApart()
    const at = stationAt(station30)
    const target = drawing()
    // The test environment lays nothing out: every row is from 500 to 520 px down a list 98 px high inside its borders.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        return this.dataset.rowKey === undefined
          ? DOMRect.fromRect({ width: 300, height: 100 })
          : DOMRect.fromRect({ y: 500, width: 300, height: 20 })
      },
    )

    await user.pointer({ target, coords: at })

    expect(
      screen.getByRole('group', { name: 'Readings of segment 3' }).scrollTop,
    ).toBe(422)
  })

  it('shows no tooltip while the station menu is open', async () => {
    const user = userEvent.setup()
    await openApart()
    await user.pointer({ target: drawing(), coords: stationAt(station12) })
    expect(screen.getByText(/^Station 1\.2 ·/)).toBeVisible()

    await pressStation(user, station12)

    expect(screen.getByRole('menu')).toBeInTheDocument()
    expect(screen.queryByText(/^Station 1\.2 ·/)).toBeNull()
  })

  it('shows no tooltip while asking about the depths of the stations to connect', async () => {
    const user = userEvent.setup()
    const { apart } = connectedProjectMap()
    apart.groups[1].segments[0].stations[0].depth = 20
    await openProjectMap(async (url) =>
      jsonResponse(url.endsWith('/map') ? apart : project),
    )
    await choose(user, station12, 'Connect to…')
    await user.pointer({ target: drawing(), coords: stationAt(station30) })
    expect(screen.getByText(/^Station 3\.0 ·/)).toBeVisible()

    await pressStation(user, station30)

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.queryByText(/^Station 3\.0 ·/)).toBeNull()
  })

  it('drops the highlight and the tooltip once another segment is selected from the keyboard', async () => {
    const user = userEvent.setup()
    await openApart()
    await user.pointer({ target: drawing(), coords: stationAt(station30) })

    act(() => selector().focus())
    await user.keyboard('{Enter}{Home}{Enter}')

    expect(selector()).toHaveTextContent('Segment 1')
    expect(screen.queryByText(/^Station 3\.0 ·/)).toBeNull()
    expect(highlightedIn(drawing()).stations).toEqual([])
  })

  it('keeps highlighting and showing tooltips while connecting', async () => {
    const user = userEvent.setup()
    await openApart()
    await choose(user, station12, 'Connect to…')

    await user.pointer({ target: drawing(), coords: stationAt(station30) })

    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(highlightedRows()).toEqual(['Station 3.0'])
    expect(highlightedIn(drawing()).stations).toEqual([station30])
    expect(screen.getByText(/^Station 3\.0 ·/)).toBeVisible()
  })
})
