import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { highlightedRows, row } from '../segments/entry/fixtures'
import {
  alongShot,
  arrowAt,
  arrows,
  shotMiddle,
  stationAt,
} from '../segments/map/fixtures'
import { jsonResponse } from '../test/mockFetch'
import { projectMap } from './fixtures'
import {
  choose,
  clickAt,
  draggable,
  drawing,
  heldResponse,
  openForChanges,
  saved,
  selector,
  signedInForEachTest,
  spotLabels,
} from './projectMapPageTesting'

vi.mock('../telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

signedInForEachTest()

// Where projectMap's shots are drawn, counting every segment's in turn: 1.1, 1.2, which is a jump shot with a white
// arrow halfway along it, and 3.1.
const shot12 = 1
const shot31 = 2

// The project map with nothing on shot 1.2.
function withoutArrow() {
  const map = projectMap()
  map.groups[0].segments[0].shots[1].lineMarkers = []
  return map
}

const item = (name: string) => screen.getByRole('menuitem', { name })

describe('project map page, changing a shot from its menu', () => {
  it('opens the menu of a shot tapped, on its segment in the list, with its row highlighted', async () => {
    const user = userEvent.setup()
    await openForChanges(projectMap, async () => saved())

    await user.pointer({
      keys: '[TouchA]',
      target: draggable(drawing()),
      coords: shotMiddle(shot31),
    })

    expect(
      within(screen.getByRole('menu', { name: 'Shot 3.1' }))
        .getAllByRole('menuitem')
        .map(({ textContent }) => textContent),
    ).toEqual([
      'Mark as jump shot',
      'Add arrow here',
      'Add cookie here',
      'Add REM here',
    ])
    expect(selector()).toHaveTextContent('Segment 3')
    expect(highlightedRows()).toEqual(['Shot 3.1'])
  })

  it('saves the shot type as it is chosen, showing it at once', async () => {
    const user = userEvent.setup()
    const { sent } = await openForChanges(
      withoutArrow,
      () => heldResponse().response,
    )
    expect(row('Shot 1.2')).toHaveTextContent('Jump shot')

    await clickAt(user, shotMiddle(shot12))
    await user.click(item('Mark as permanent shot'))

    expect(row('Shot 1.2')).not.toHaveTextContent('Jump shot')
    expect(sent()).toEqual([
      { change: 'PUT shots/1001/type', values: { type: 'permanent' } },
    ])
  })

  it('sends a second change to a shot’s type only once the first has been answered, so they are stored in the order made', async () => {
    const user = userEvent.setup()
    const first = heldResponse()
    const answers = [first.response, Promise.resolve(saved())]
    const { sent } = await openForChanges(withoutArrow, () => answers.shift()!)
    const types = () => sent().map(({ values }) => values)

    await clickAt(user, shotMiddle(shot12))
    await user.click(item('Mark as permanent shot'))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    await clickAt(user, shotMiddle(shot12))
    await user.click(item('Mark as jump shot'))
    expect(row('Shot 1.2')).toHaveTextContent('Jump shot')
    expect(types()).toEqual([{ type: 'permanent' }])

    await first.land(saved())

    await waitFor(() =>
      expect(types()).toEqual([{ type: 'permanent' }, { type: 'jump' }]),
    )
  })

  it('says so when a shot type can’t be saved, and puts it back', async () => {
    const user = userEvent.setup()
    await openForChanges(
      withoutArrow,
      async () => new Response(null, { status: 500 }),
    )

    await clickAt(user, shotMiddle(shot12))
    await user.click(item('Mark as permanent shot'))

    expect(
      await screen.findByText('Unable to save the shot type.'),
    ).toBeInTheDocument()
    expect(row('Shot 1.2')).toHaveTextContent('Jump shot')
  })

  it('adds an arrow where the shot was clicked, with its panel open on it at once, and keeps the panel open as it is stored, changing it from then on', async () => {
    const user = userEvent.setup()
    let stored = withoutArrow()
    const added = heldResponse()
    const answers = [added.response, Promise.resolve(saved())]
    const { sent } = await openForChanges(
      () => stored,
      () => answers.shift()!,
    )
    const clicked = alongShot(shot12, 0.25)

    await clickAt(user, clicked)
    await user.click(item('Add arrow here'))

    expect(arrowAt()).toEqual({
      clientX: expect.closeTo(clicked.clientX) as number,
      clientY: expect.closeTo(clicked.clientY) as number,
    })
    const panel = screen.getByRole('dialog', { name: 'Arrow on Shot 1.2' })
    expect(highlightedRows()).toEqual(['Shot 1.2'])
    // Chosen before the API has given the arrow its id, so it waits for it.
    await user.click(within(panel).getByLabelText(/towards Station 1\.2/))
    const arrow = {
      position: expect.closeTo(0.25) as number,
      type: 'arrow' as const,
      color: 'red' as const,
      note: '',
    }
    const post = {
      change: 'POST line-markers',
      values: { ...arrow, shotId: 1001, direction: 'towardsFrom' },
    }
    expect(sent()).toEqual([post])

    const created = { ...arrow, id: 302, position: 0.25, note: null }
    stored = withoutArrow()
    stored.groups[0].segments[0].shots[1].lineMarkers = [
      { ...created, direction: 'towardsTo' },
    ]
    await added.land(
      jsonResponse({ ...created, direction: 'towardsFrom' }, 201),
    )

    await waitFor(() =>
      expect(sent()).toEqual([
        post,
        {
          change: 'PUT line-markers/302',
          values: {
            ...arrow,
            shotId: 1001,
            direction: 'towardsTo',
            note: null,
          },
        },
      ]),
    )
    expect(arrows()).toHaveLength(1)
    expect(panel).toBeInTheDocument()
    expect(within(panel).getByLabelText(/towards Station 1\.2/)).toBeChecked()
  })

  it('takes a line marker that can’t be added off the drawing, closes its panel and shows the API’s message', async () => {
    const user = userEvent.setup()
    const message = 'A shot can have at most 50 line markers.'
    const refused = heldResponse()
    await openForChanges(withoutArrow, () => refused.response)
    await clickAt(user, shotMiddle(shot12))
    await user.click(item('Add arrow here'))
    expect(arrows()).toHaveLength(1)

    await refused.land(jsonResponse({ errors: { shotId: [message] } }, 400))

    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(arrows()).toHaveLength(0)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(highlightedRows()).toEqual([])
  })

  it('opens neither a shot’s menu nor a line marker’s panel while connecting, when a click picks the station under a line marker', async () => {
    const user = userEvent.setup()
    // The arrow is at station 1.1, where shot 1.2 starts.
    const stored = projectMap()
    stored.groups[0].segments[0].shots[1].lineMarkers[0].position = 0
    const { sent } = await openForChanges(
      () => stored,
      async () => jsonResponse({ id: 1, stationId: 102, otherStationId: 121 }),
    )
    await choose(user, 3, 'Connect to…')

    await clickAt(user, shotMiddle(shot12))
    expect(screen.queryByRole('menu')).toBeNull()
    expect(screen.getByRole('status')).toBeInTheDocument()

    stored.connections = [{ id: 1, stationId: 102, otherStationId: 121 }]
    await clickAt(user, stationAt(1))
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(spotLabels()).toEqual(['1.1 / 3.0']))
    expect(sent().map(({ change }) => change)).toEqual(['POST connections'])
  })
})
