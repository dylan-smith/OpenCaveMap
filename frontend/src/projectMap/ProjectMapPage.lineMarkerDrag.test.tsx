import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import {
  alongShot,
  arrowAt,
  moved,
  pointerOn,
  shifted,
  shotMiddle,
  stations,
} from '../segments/map/fixtures'
import { highlightedRows } from '../segments/entry/fixtures'
import { fill } from '../test/fill'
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
} from './projectMapPageTesting'

vi.mock('../telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

signedInForEachTest()

// Where projectMap's shots 1.1, 1.2 and 3.1 are drawn. Shot 1.2 has the arrow, halfway along it.
const shot11 = 0
const shot12 = 1
const shot31 = 2

type At = ReturnType<typeof arrowAt>

const near = ({ clientX, clientY }: At) => ({
  clientX: expect.closeTo(clientX) as number,
  clientY: expect.closeTo(clientY) as number,
})

async function drag(user: UserEvent, from: At, to: At) {
  await user.pointer([
    { keys: '[MouseLeft>]', target: draggable(drawing()), coords: from },
    { coords: to },
    { keys: '[/MouseLeft]' },
  ])
}

const put = (shotId: number, position: number) => ({
  change: 'PUT line-markers/301',
  values: {
    shotId,
    position: expect.closeTo(position) as number,
    type: 'arrow',
    direction: 'towardsTo',
    color: 'white',
    note: null,
  },
})

describe('project map page, dragging a line marker', () => {
  it('moves it onto another shot of its segment as it is dragged, without panning, and saves it once, as it is dropped', async () => {
    const user = userEvent.setup()
    const held = heldResponse()
    const stored = projectMap()
    const { sent } = await openForChanges(
      () => stored,
      () => held.response,
    )
    const drawn = stations()

    await user.pointer([
      {
        keys: '[MouseLeft>]',
        target: draggable(drawing()),
        coords: arrowAt(),
      },
      { coords: alongShot(shot12, 0.2) },
      { coords: alongShot(shot11, 0.25) },
    ])
    expect(arrowAt()).toEqual(near(alongShot(shot11, 0.25)))
    expect(sent()).toEqual([])
    await user.pointer({ keys: '[/MouseLeft]' })

    expect(sent()).toEqual([put(1000, 0.25)])
    expect(arrowAt()).toEqual(near(alongShot(shot11, 0.25)))
    expect(stations()).toEqual(drawn)
    expect(screen.queryByRole('dialog')).toBeNull()

    const { shots } = stored.groups[0].segments[0]
    shots[0].lineMarkers = [{ ...shots[1].lineMarkers[0], position: 0.25 }]
    shots[1].lineMarkers = []
    await held.land(saved())
    expect(arrowAt()).toEqual(near(alongShot(shot11, 0.25)))
  })

  it('moves it onto a shot of another segment, whose line marker it then is, in the list and the tooltip', async () => {
    const user = userEvent.setup()
    const { sent } = await openForChanges(
      projectMap,
      () => heldResponse().response,
    )
    const target = draggable(drawing())
    await user.pointer([
      { keys: '[MouseLeft>]', target, coords: arrowAt() },
      { coords: alongShot(shot31, 0.25) },
    ])
    expect(arrowAt()).toEqual(near(alongShot(shot31, 0.25)))
    await user.pointer({ keys: '[/MouseLeft]' })

    expect(sent()).toEqual([put(1200, 0.25)])
    expect(arrowAt()).toEqual(near(alongShot(shot31, 0.25)))
    expect(selector()).toHaveTextContent('Segment 3')
    await user.pointer({ target, coords: moved(arrowAt(), 1, 0) })
    expect(
      screen.getByText(/^White arrow · .*Station 3\.1/),
    ).toBeInTheDocument()
    expect(highlightedRows()).toEqual(['Shot 3.1'])
  })

  it('saves it to the shot it is on when the map read again meanwhile has its segments in another order', async () => {
    const user = userEvent.setup()
    const added = heldResponse()
    const stored = projectMap()
    const [arrow] = stored.groups[0].segments[0].shots[1].lineMarkers
    stored.groups[0].segments[0].shots[1].lineMarkers = []
    const answers = [added.response]
    const { sent } = await openForChanges(
      () => stored,
      () => answers.shift() ?? heldResponse().response,
    )
    await clickAt(user, alongShot(shot12, 0.5))
    await user.click(screen.getByRole('menuitem', { name: 'Add arrow here' }))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    await user.pointer([
      { keys: '[MouseLeft>]', target: draggable(drawing()), coords: arrowAt() },
      { coords: alongShot(shot31, 0.25) },
    ])
    const created = { ...arrow, id: 302 }
    stored.groups[0].segments[0].shots[1].lineMarkers = [created]
    stored.groups.reverse()
    await added.land(jsonResponse(created, 201))
    await user.pointer({ keys: '[/MouseLeft]' })

    expect(sent().slice(1)).toMatchObject([
      { change: 'PUT line-markers/302', values: { shotId: 1200 } },
    ])
  })

  it('goes on dragging one just added as the API stores it, and saves it where it is dropped', async () => {
    const user = userEvent.setup()
    const added = heldResponse()
    const stored = projectMap()
    const { shots } = stored.groups[0].segments[0]
    const [arrow] = shots[1].lineMarkers
    shots[1].lineMarkers = []
    const answers = [added.response]
    const { sent } = await openForChanges(
      () => stored,
      () => answers.shift() ?? heldResponse().response,
    )
    await clickAt(user, alongShot(shot12, 0.5))
    await user.click(screen.getByRole('menuitem', { name: 'Add arrow here' }))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    await user.pointer([
      { keys: '[MouseLeft>]', target: draggable(drawing()), coords: arrowAt() },
      { coords: alongShot(shot12, 0.2) },
    ])
    const created = { ...arrow, id: 302 }
    shots[1].lineMarkers = [created]
    await added.land(jsonResponse(created, 201))
    expect(arrowAt()).toEqual(near(alongShot(shot12, 0.2)))
    await user.pointer([
      { coords: alongShot(shot31, 0.25) },
      { keys: '[/MouseLeft]' },
    ])

    expect(arrowAt()).toEqual(near(alongShot(shot31, 0.25)))
    expect(sent().slice(1)).toMatchObject([
      { change: 'PUT line-markers/302', values: { shotId: 1200 } },
    ])
  })

  it('puts it back where it was, saving nothing, when the drag is cancelled', async () => {
    const { sent } = await openForChanges(projectMap, async () => saved())
    const before = arrowAt()
    const target = draggable(drawing())
    const mouse = pointerOn(target, 'mouse', 1)

    mouse.down(before)
    mouse.move(alongShot(shot12, 0.2))
    expect(arrowAt()).toEqual(near(alongShot(shot12, 0.2)))
    fireEvent.pointerCancel(target, { pointerId: 1, pointerType: 'mouse' })

    expect(arrowAt()).toEqual(before)
    expect(sent()).toEqual([])
  })

  it('puts it back on its old segment, with the API’s message, when the move to another is refused', async () => {
    const user = userEvent.setup()
    const message = 'A shot can have at most 50 line markers.'
    await openForChanges(projectMap, async () =>
      jsonResponse({ errors: { shotId: [message] } }, 400),
    )
    const before = arrowAt()

    await drag(user, before, shotMiddle(shot31))

    expect(await screen.findByText(message)).toBeInTheDocument()
    await waitFor(() => expect(arrowAt()).toEqual(before))
  })

  it('takes the panel open on it, and the list, back to its old segment when the move is refused', async () => {
    const user = userEvent.setup()
    const held = heldResponse()
    await openForChanges(projectMap, () => held.response)
    await drag(user, arrowAt(), alongShot(shot31, 0.25))
    await clickAt(user, arrowAt())
    expect(
      screen.getByRole('dialog', { name: 'Arrow on Shot 3.1' }),
    ).toBeInTheDocument()
    await fill(user, screen.getByLabelText('Note'), 'Exit')

    await held.land(new Response(null, { status: 500 }))

    const panel = screen.getByRole('dialog', { name: 'Arrow on Shot 1.2' })
    expect(within(panel).getByLabelText('Note')).toHaveValue('Exit')
    expect(selector()).toHaveTextContent('Segment 1')
    expect(highlightedRows()).toEqual(['Shot 1.2'])
  })

  it('pans the drawing with a drag that starts off it', async () => {
    const user = userEvent.setup()
    const { sent } = await openForChanges(projectMap, async () => saved())
    const drawn = stations()
    const start = alongShot(shot12, 0.1)

    await drag(user, start, moved(start, 10, -15))

    expect(stations()).toEqual(shifted(drawn, 10, -15))
    expect(sent()).toEqual([])
  })

  it('pans the drawing with a drag that starts on it while connecting', async () => {
    const user = userEvent.setup()
    const { sent } = await openForChanges(projectMap, async () => saved())
    await choose(user, 3, 'Connect to…')
    const drawn = stations()

    await drag(user, arrowAt(), moved(arrowAt(), 10, -15))

    expect(stations()).toEqual(shifted(drawn, 10, -15))
    expect(arrowAt()).toEqual(near(shotMiddle(shot12)))
    expect(sent()).toEqual([])
  })
})
