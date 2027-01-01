import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { highlightedRows } from '../segments/entry/fixtures'
import {
  highlightedIn,
  moved,
  placingGuideShown,
  pointerOn,
  shifted,
  shotMiddle,
  stations,
  unsurveyedLineStub,
} from '../segments/map/fixtures'
import { jsonResponse } from '../test/mockFetch'
import type { ProjectMapShot } from './api'
import { connectedProjectMap, projectMap } from './fixtures'
import {
  choose,
  clickAt,
  draggable,
  drawing,
  heldResponse,
  openForChanges,
  saved,
  signedInForEachTest,
} from './projectMapPageTesting'

vi.mock('../telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

signedInForEachTest()

// Where projectMap's shot 1.2 is drawn, which heads north from the end of shot 1.1, whose middle its unsurveyed line
// starts at, heading north.
const shot12 = 1

type ProjectMapUnsurveyedLine = ProjectMapShot['unsurveyedLines'][number]

type At = ReturnType<typeof shotMiddle>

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

const tooltip = () => screen.queryByText(/^(Unsurveyed line|Shot|Station) .*·/)

describe('project map page, dragging an unsurveyed line', () => {
  it('moves it by its start beside another shot of its segment, showing the distance in the project’s unit system in place of the tooltip, and saves it once, as it is dropped', async () => {
    const user = userEvent.setup()
    const held = heldResponse()
    const { sent } = await openForChanges(
      () => ({ ...projectMap(), unitSystem: 'imperial' }),
      () => held.response,
    )
    const { start } = unsurveyedLineStub()
    const beside = moved(shotMiddle(shot12), 20, 0)
    const target = draggable(drawing())
    await user.pointer({ target, coords: start })
    expect(tooltip()).toBeVisible()

    await user.pointer([
      { keys: '[MouseLeft>]', target, coords: start },
      { coords: moved(start, 0, 20) },
      { coords: beside },
    ])
    const distance = Number(
      /^([\d.]+) ft$/.exec(placingGuideShown() ?? '')?.[1],
    )
    expect(distance).toBeGreaterThan(0)
    expect(highlightedRows()).toEqual(['Shot 1.2'])
    await waitFor(() => expect(tooltip()).toBeNull())
    expect(unsurveyedLineStub().start).toEqual(near(beside))
    expect(sent()).toEqual([])
    await user.pointer({ keys: '[/MouseLeft]' })

    expect(placingGuideShown()).toBeUndefined()
    expect(unsurveyedLineStub().start).toEqual(near(beside))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(sent()).toEqual([
      {
        change: 'PUT unsurveyed-lines/401',
        values: {
          shotId: 1001,
          position: expect.closeTo(0.5) as number,
          offsetDistance: expect.closeTo(distance * 0.3048, 1) as number,
          offsetDirection: expect.closeTo(90) as number,
          direction: 0,
          note: null,
        },
      },
    ])
  })

  it('re-aims it by its far end, showing the direction, and saves it where it was', async () => {
    const user = userEvent.setup()
    const { sent } = await openForChanges(
      projectMap,
      () => heldResponse().response,
    )
    const { start, end } = unsurveyedLineStub()

    await user.pointer([
      { keys: '[MouseLeft>]', target: draggable(drawing()), coords: end },
      { coords: moved(start, 60, 0) },
    ])
    expect(placingGuideShown()).toBe('90°')
    expect(highlightedRows()).toEqual(['Shot 1.1'])
    await user.pointer({ keys: '[/MouseLeft]' })

    expect(unsurveyedLineStub()).toEqual({
      start,
      end: near(moved(start, 40, 0)),
    })
    expect(sent()).toEqual([
      {
        change: 'PUT unsurveyed-lines/401',
        values: {
          shotId: 1000,
          position: 0.5,
          offsetDistance: 0,
          offsetDirection: 90,
          direction: expect.closeTo(90) as number,
          note: null,
        },
      },
    ])
  })

  it('keeps it off its own segment’s shot, highlighted, on another segment’s shot at a connected point', async () => {
    const user = userEvent.setup()
    const { apart } = connectedProjectMap()
    // Off shot 2.1, which is drawn third and starts where shot 1.1 ends.
    apart.groups[0].segments[1].shots[0].unsurveyedLines = [
      {
        id: 402,
        position: 0.5,
        offsetDistance: 0,
        offsetDirection: 0,
        direction: 90,
        note: null,
      },
    ]
    const { sent } = await openForChanges(
      () => apart,
      () => heldResponse().response,
    )

    await user.pointer([
      {
        keys: '[MouseLeft>]',
        target: draggable(drawing()),
        coords: unsurveyedLineStub().start,
      },
      { coords: shotMiddle(0) },
    ])
    expect(highlightedIn(drawing()).shots).toEqual([2])
    expect(highlightedRows()).toEqual(['Shot 2.1'])
    await user.pointer({ keys: '[/MouseLeft]' })

    expect(sent()).toMatchObject([
      { values: { shotId: 1100, position: 0, direction: 90 } },
    ])
  })

  it('goes on dragging one just placed as the API stores it, and saves it where it is dropped', async () => {
    const user = userEvent.setup()
    const added = heldResponse()
    const stored = projectMap()
    stored.groups[0].segments[0].shots[0].unsurveyedLines = []
    const answers = [added.response]
    const { sent } = await openForChanges(
      () => stored,
      () => answers.shift() ?? heldResponse().response,
    )
    const placedAt = moved(shotMiddle(0), 0, 20)
    await user.click(
      screen.getByRole('button', { name: 'Add unsurveyed line' }),
    )
    await clickAt(user, placedAt)
    await clickAt(user, moved(placedAt, 40, 0))
    const first = moved(shotMiddle(shot12), 20, 0)
    const last = moved(shotMiddle(shot12), 30, 0)

    await user.pointer([
      {
        keys: '[MouseLeft>]',
        target: draggable(drawing()),
        coords: unsurveyedLineStub().start,
      },
      { coords: first },
    ])
    const [{ values }] = sent()
    const created = {
      ...(values as object),
      id: 402,
    } as ProjectMapUnsurveyedLine
    stored.groups[0].segments[0].shots[0].unsurveyedLines = [created]
    await added.land(jsonResponse(created, 201))
    expect(unsurveyedLineStub().start).toEqual(near(first))
    await user.pointer([{ coords: last }, { keys: '[/MouseLeft]' }])

    expect(unsurveyedLineStub().start).toEqual(near(last))
    expect(placingGuideShown()).toBeUndefined()
    expect(sent().slice(1)).toMatchObject([
      { change: 'PUT unsurveyed-lines/402', values: { shotId: 1001 } },
    ])
  })

  it('puts it back where it was, saving nothing, when the drag is cancelled', async () => {
    const { sent } = await openForChanges(projectMap, async () => saved())
    const before = unsurveyedLineStub()
    const beside = moved(shotMiddle(shot12), 20, 0)
    const target = draggable(drawing())
    const mouse = pointerOn(target, 'mouse', 1)

    mouse.down(before.start)
    mouse.move(beside)
    expect(unsurveyedLineStub().start).toEqual(near(beside))
    fireEvent.pointerCancel(target, { pointerId: 1, pointerType: 'mouse' })

    expect(unsurveyedLineStub()).toEqual(before)
    expect(placingGuideShown()).toBeUndefined()
    expect(sent()).toEqual([])
  })

  it('puts it back where it was, with the API’s message, when the move is refused', async () => {
    const user = userEvent.setup()
    const message = 'A shot can have at most 50 unsurveyed lines.'
    await openForChanges(projectMap, async () =>
      jsonResponse({ errors: { shotId: [message] } }, 400),
    )
    const before = unsurveyedLineStub()

    await drag(user, before.start, moved(shotMiddle(shot12), 20, 0))

    expect(await screen.findByText(message)).toBeInTheDocument()
    await waitFor(() => expect(unsurveyedLineStub()).toEqual(before))
  })

  it('pans the drawing with a drag that starts on it while connecting', async () => {
    const user = userEvent.setup()
    const { sent } = await openForChanges(projectMap, async () => saved())
    await choose(user, 3, 'Connect to…')
    const drawn = stations()
    const { start } = unsurveyedLineStub()

    await drag(user, start, moved(start, 10, -15))

    expect(stations()).toEqual(shifted(drawn, 10, -15))
    expect(unsurveyedLineStub().start).toEqual(near(moved(start, 10, -15)))
    expect(sent()).toEqual([])
  })
})
