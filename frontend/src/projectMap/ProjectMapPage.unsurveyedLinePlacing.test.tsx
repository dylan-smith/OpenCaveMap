import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { highlightedRows } from '../segments/entry/fixtures'
import {
  moved,
  shotMiddle,
  unsurveyedLineMiddle,
  unsurveyedLines,
} from '../segments/map/fixtures'
import { jsonResponse } from '../test/mockFetch'
import { projectMap } from './fixtures'
import {
  choose,
  clickAt,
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

// Where projectMap's shot 3.1, which heads south, is drawn, counting every segment's shots in turn.
const shot31 = 2

// The drawing's corner, beyond the margin it keeps around the stations, and so out of reach of them and the shots.
const emptySpace = { clientX: 1, clientY: 1 }

const addButton = () =>
  screen.getByRole('button', { name: 'Add unsurveyed line' })
const guide = () => screen.queryByTestId('segment-map-placing-guide')
const guideText = () => screen.getByTestId('segment-map-placing-text')

// The project map with no unsurveyed line.
function withoutLine() {
  const map = projectMap()
  map.groups[0].segments[0].shots[0].unsurveyedLines = []
  return map
}

// Places a line 15 units east of the middle of shot 3.1, heading east.
async function placeBesideShot31(user: UserEvent) {
  const start = moved(shotMiddle(shot31), 15, 0)
  await clickAt(user, start)
  await clickAt(user, moved(start, 30, 0))
}

describe('project map page, adding an unsurveyed line', () => {
  it('places one with the button off the nearest shot of any segment, with a segment map’s guide in the project’s unit system, and saves it at once in metres, on its segment in the list', async () => {
    const user = userEvent.setup()
    const added = heldResponse()
    let stored = { ...withoutLine(), unitSystem: 'imperial' as const }
    const { sent } = await openForChanges(
      () => stored,
      () => added.response,
    )
    const start = moved(shotMiddle(shot31), 15, 0)

    await user.click(addButton())
    expect(addButton()).toHaveAttribute('aria-pressed', 'true')
    await user.pointer({ target: drawing(), coords: start })
    const distance = Number(/^([\d.]+) ft$/.exec(guideText().textContent)?.[1])
    expect(highlightedRows()).toEqual(['Shot 3.1'])
    await clickAt(user, start)
    await user.pointer({ target: drawing(), coords: moved(start, 30, 0) })
    expect(guideText()).toHaveTextContent('90°')
    expect(sent()).toEqual([])
    await clickAt(user, moved(start, 30, 0))

    expect(guide()).toBeNull()
    expect(addButton()).toHaveAttribute('aria-pressed', 'false')
    expect(unsurveyedLines()).toHaveLength(1)
    expect(selector()).toHaveTextContent('Segment 3')
    const line = {
      position: expect.closeTo(0.5) as number,
      offsetDistance: expect.closeTo(distance * 0.3048, 1) as number,
      offsetDirection: expect.closeTo(90) as number,
      direction: expect.closeTo(90) as number,
      note: null,
    }
    expect(sent()).toEqual([
      { change: 'POST unsurveyed-lines', values: { ...line, shotId: 1200 } },
    ])

    const created = {
      id: 402,
      position: 0.5,
      offsetDistance: distance * 0.3048,
      offsetDirection: 90,
      direction: 90,
      note: null,
    }
    stored = { ...withoutLine(), unitSystem: 'imperial' }
    stored.groups[1].segments[0].shots[0].unsurveyedLines = [created]
    await added.land(jsonResponse(created, 201))
    expect(unsurveyedLines()).toHaveLength(1)
  })

  it('starts placing from the menu a click on empty space opens, and Escape ends it, saving nothing', async () => {
    const user = userEvent.setup()
    const { sent } = await openForChanges(projectMap, async () => saved())

    await clickAt(user, emptySpace)
    await user.click(
      within(screen.getByRole('menu', { name: 'Project map' })).getByRole(
        'menuitem',
        { name: 'Add unsurveyed line' },
      ),
    )
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    await clickAt(user, moved(shotMiddle(shot31), 15, 0))
    expect(guide()).not.toBeNull()
    await user.keyboard('{Escape}')

    expect(guide()).toBeNull()
    expect(addButton()).toHaveAttribute('aria-pressed', 'false')
    expect(sent()).toEqual([])
  })

  it('ends placing when a station’s menu is opened from the keyboard', async () => {
    const user = userEvent.setup()
    await openForChanges(projectMap, async () => saved())
    await user.click(addButton())

    act(() => screen.getByRole('button', { name: 'Station 3.0' }).focus())
    await user.keyboard('{Enter}')
    await user.keyboard('{Escape}')

    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect(addButton()).toHaveAttribute('aria-pressed', 'false')
  })

  it('takes a line that can’t be added off the drawing, with the API’s message', async () => {
    const user = userEvent.setup()
    const message = 'A shot can have at most 50 unsurveyed lines.'
    const refused = heldResponse()
    await openForChanges(withoutLine, () => refused.response)
    await user.click(addButton())
    await placeBesideShot31(user)
    expect(unsurveyedLines()).toHaveLength(1)

    await refused.land(jsonResponse({ errors: { shotId: [message] } }, 400))

    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(unsurveyedLines()).toHaveLength(0)
  })

  it('opens no menu on empty space and no panel, and disables the button, while connecting', async () => {
    const user = userEvent.setup()
    await openForChanges(projectMap, async () => saved())
    await choose(user, 3, 'Connect to…')

    expect(addButton()).toBeDisabled()
    await clickAt(user, emptySpace)
    expect(screen.queryByRole('menu')).toBeNull()
    await clickAt(user, unsurveyedLineMiddle())
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })
})
