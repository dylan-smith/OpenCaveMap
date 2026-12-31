import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { highlightedRows } from '../segments/entry/fixtures'
import { unsurveyedLineMiddle, unsurveyedLines } from '../segments/map/fixtures'
import { fill } from '../test/fill'
import { projectMap } from './fixtures'
import {
  clickAt,
  heldResponse,
  openForChanges,
  pressStation,
  saved,
  selector,
  signedInForEachTest,
} from './projectMapPageTesting'

vi.mock('../telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

signedInForEachTest()

const panel = () =>
  screen.getByRole('dialog', { name: 'Unsurveyed line off Shot 1.1' })
const noteField = () => within(panel()).getByLabelText('Note')
const closed = () =>
  waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

describe('project map page, changing an unsurveyed line in its panel', () => {
  it('opens the panel of a line clicked, over the station under it, on its segment in the list, with its shot’s row highlighted and its distance in the project’s unit system', async () => {
    const user = userEvent.setup()
    const map = { ...projectMap(), unitSystem: 'imperial' as const }
    // Starts south of station 1.0 and heads north past it, so the middle of its stub is within reach of the station.
    map.groups[0].segments[0].shots[0].unsurveyedLines[0] = {
      id: 401,
      position: 0,
      offsetDistance: 3.048,
      offsetDirection: 180,
      direction: 0,
      note: 'Gold line',
    }
    await openForChanges(
      () => map,
      async () => saved(),
    )
    // Station 3.0's menu, which leaves the list on segment 3.
    await pressStation(user, 3)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect(selector()).toHaveTextContent('Segment 3')

    await clickAt(user, unsurveyedLineMiddle())

    expect(panel()).toHaveTextContent('10 ft off the surveyed line')
    expect(panel()).toHaveTextContent('Heading 0°')
    expect(noteField()).toHaveValue('Gold line')
    expect(selector()).toHaveTextContent('Segment 1')
    expect(highlightedRows()).toEqual(['Shot 1.1'])
  })

  it('saves a note as the panel closes, once, and nothing when it is as it was', async () => {
    const user = userEvent.setup()
    const map = projectMap()
    const { sent } = await openForChanges(
      () => map,
      async () => saved(),
    )
    await clickAt(user, unsurveyedLineMiddle())

    await fill(user, noteField(), 'Goes down')
    expect(sent()).toEqual([])
    map.groups[0].segments[0].shots[0].unsurveyedLines[0].note = 'Goes down'
    await user.keyboard('{Escape}')

    await closed()
    expect(sent()).toEqual([
      {
        change: 'PUT unsurveyed-lines/401',
        values: {
          shotId: 1000,
          position: 0.5,
          offsetDistance: 0,
          offsetDirection: 90,
          direction: 0,
          note: 'Goes down',
        },
      },
    ])

    await clickAt(user, unsurveyedLineMiddle())
    expect(noteField()).toHaveValue('Goes down')
    await user.keyboard('{Escape}')
    await closed()
    expect(sent()).toHaveLength(1)
  })

  it('removes the line, sending nothing typed in its note', async () => {
    const user = userEvent.setup()
    const { sent } = await openForChanges(
      projectMap,
      () => heldResponse().response,
    )
    await clickAt(user, unsurveyedLineMiddle())
    await fill(user, noteField(), 'Goes down')

    await user.click(within(panel()).getByRole('button', { name: 'Remove' }))

    expect(unsurveyedLines()).toHaveLength(0)
    await closed()
    expect(sent()).toEqual([
      { change: 'DELETE unsurveyed-lines/401', values: undefined },
    ])
  })

  it('puts back a line that can’t be removed, and says so', async () => {
    const user = userEvent.setup()
    await openForChanges(
      projectMap,
      async () => new Response(null, { status: 500 }),
    )
    await clickAt(user, unsurveyedLineMiddle())
    await user.click(within(panel()).getByRole('button', { name: 'Remove' }))

    expect(
      await screen.findByText('Unable to save the unsurveyed line.'),
    ).toBeInTheDocument()
    expect(unsurveyedLines()).toHaveLength(1)
  })
})
