import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { highlightedRows } from '../segments/entry/fixtures'
import { arrowAt, arrows } from '../segments/map/fixtures'
import { fill } from '../test/fill'
import { jsonResponse } from '../test/mockFetch'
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

// The project map's arrow, on shot 1.2, as it is sent.
const arrow = {
  shotId: 1001,
  position: 0.5,
  type: 'arrow',
  direction: 'towardsTo',
  color: 'white',
  note: null,
}
const put = (values: object) => ({
  change: 'PUT line-markers/301',
  values: { ...arrow, ...values },
})

const panel = () => screen.getByRole('dialog', { name: 'Arrow on Shot 1.2' })
const noteField = () => within(panel()).getByLabelText('Note')

async function chooseBlue(user: UserEvent) {
  await user.click(within(panel()).getByRole('combobox', { name: 'Color' }))
  await user.click(screen.getByRole('option', { name: 'Blue' }))
}

describe('project map page, changing a line marker in its panel', () => {
  it('opens the panel of a line marker clicked, over the station under it, on its segment in the list, with its shot’s row highlighted', async () => {
    const user = userEvent.setup()
    const map = projectMap()
    map.groups[0].segments[0].shots[1].lineMarkers[0].position = 0
    await openForChanges(
      () => map,
      async () => saved(),
    )
    // Station 3.0's menu, which leaves the list on segment 3.
    await pressStation(user, 3)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect(selector()).toHaveTextContent('Segment 3')

    await clickAt(user, arrowAt())

    expect(panel()).toBeInTheDocument()
    expect(selector()).toHaveTextContent('Segment 1')
    expect(highlightedRows()).toEqual(['Shot 1.2'])
  })

  it('saves a direction and a color as each is chosen, and leaves the panel open', async () => {
    const user = userEvent.setup()
    const { sent } = await openForChanges(projectMap, async () => saved())
    await clickAt(user, arrowAt())

    await user.click(within(panel()).getByLabelText(/towards Station 1\.1/))
    await waitFor(() =>
      expect(sent()).toEqual([put({ direction: 'towardsFrom' })]),
    )
    await chooseBlue(user)

    await waitFor(() => expect(sent()).toHaveLength(2))
    expect(sent()[1]).toMatchObject({ values: { color: 'blue' } })
    expect(panel()).toBeInTheDocument()
  })

  it('saves a note as the panel closes, once, and nothing when it is as it was', async () => {
    const user = userEvent.setup()
    const map = projectMap()
    const { sent } = await openForChanges(
      () => map,
      async () => saved(),
    )
    await clickAt(user, arrowAt())

    await fill(user, noteField(), 'Exit 300 m')
    expect(noteField()).toHaveValue('Exit 300 m')
    expect(sent()).toEqual([])
    map.groups[0].segments[0].shots[1].lineMarkers[0].note = 'Exit 300 m'
    await user.keyboard('{Escape}')

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(sent()).toEqual([put({ note: 'Exit 300 m' })])

    await clickAt(user, arrowAt())
    expect(noteField()).toHaveValue('Exit 300 m')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(sent()).toHaveLength(1)
  })

  it('takes and saves as much of a pasted note as the API does', async () => {
    const user = userEvent.setup()
    const { sent } = await openForChanges(projectMap, async () => saved())
    await clickAt(user, arrowAt())

    await fill(user, noteField(), 'x'.repeat(501))
    await user.keyboard('{Escape}')

    await waitFor(() =>
      expect(sent()).toEqual([put({ note: 'x'.repeat(500) })]),
    )
  })

  it('removes the line marker, sending nothing typed in its note', async () => {
    const user = userEvent.setup()
    const { sent } = await openForChanges(
      projectMap,
      () => heldResponse().response,
    )
    await clickAt(user, arrowAt())
    await fill(user, noteField(), 'Exit')

    await user.click(within(panel()).getByRole('button', { name: 'Remove' }))

    expect(arrows()).toHaveLength(0)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(sent()).toEqual([
      { change: 'DELETE line-markers/301', values: undefined },
    ])
  })

  it('puts a note the API refuses back as it was, with the API’s message', async () => {
    const user = userEvent.setup()
    // As when the arrow has been moved to another shot in another tab, and its old shot removed.
    const message = "That shot isn't in this project."
    await openForChanges(projectMap, async () =>
      jsonResponse({ errors: { shotId: [message] } }, 400),
    )
    await clickAt(user, arrowAt())
    await fill(user, noteField(), 'Exit')
    await user.keyboard('{Escape}')

    expect(await screen.findByText(message)).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await clickAt(user, arrowAt())
    expect(noteField()).toHaveValue('')
  })
})
