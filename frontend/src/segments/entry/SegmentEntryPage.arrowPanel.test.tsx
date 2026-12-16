import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { fill } from '../../test/fill'
import { renderAt } from '../../test/renderAt'
import {
  inEditMode,
  inMapMode,
  mockApi,
  savedSegment,
  segmentWithArrow,
  wideScreen,
  wouldPrompt,
} from '../fixtures'
import { alongShot, arrows, mapDrawing, shotMiddle } from '../map/fixtures'
import { highlightedRows } from './fixtures'

vi.mock('../../telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

beforeEach(() => {
  setSession({ token: 'test:Tester', name: 'Tester', provider: 'test' })
})

afterEach(() => {
  act(() => setSession(null))
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

// Saved segment 3 in map mode on a wide screen, whose width this returns, with a white arrow halfway along shot 3.2,
// pointing towards station 3.2, with the note "Exit". Each saved segment sent is kept in sent.
async function openWithArrow(sent: unknown[] = []) {
  const width = wideScreen()
  mockApi({
    saved: segmentWithArrow(),
    onReplace: (body) => {
      sent.push(body)
      return Promise.resolve(new Response(JSON.stringify(savedSegment())))
    },
  })
  renderAt('/projects/7/segments/12')
  await screen.findByRole('heading', { name: 'Segment 3' })
  return { width, drawing: mapDrawing(3) }
}

// The arrow's rotation on the segment map, in degrees.
function rotation() {
  const [arrow] = arrows()
  return Number(
    /rotate\(([\d.-]+)\)/.exec(arrow.getAttribute('transform') ?? '')?.[1],
  )
}

async function clickOn(
  drawing: HTMLElement,
  at: { clientX: number; clientY: number },
) {
  const user = userEvent.setup()
  await user.pointer({ keys: '[MouseLeft]', target: drawing, coords: at })
}

const panel = () => screen.getByRole('dialog', { name: 'Arrow on Shot 3.2' })

describe('an arrow on the segment map in map mode', () => {
  it('shows its own tooltip and highlights its shot’s row when pointed at, while a click elsewhere on its shot opens the shot’s menu', async () => {
    const user = userEvent.setup()
    const { drawing } = await openWithArrow()

    await user.pointer({ target: drawing, coords: shotMiddle(1) })

    expect(
      screen.getByText(
        'White arrow · Shot 3.2 · Points towards Station 3.2 · Exit',
      ),
    ).toBeVisible()
    expect(highlightedRows()).toEqual(['Shot 3.2'])
    // Three stations and two shots, and no row for the arrow.
    expect(screen.getAllByTestId('segment-row')).toHaveLength(5)

    await clickOn(drawing, alongShot(1, 0.25))

    expect(screen.getByRole('menu', { name: 'Shot 3.2' })).toBeVisible()
  })

  it('opens its panel on a click, changes it on the segment map as each change is made, closes on Escape staying in map mode, and saves the changes', async () => {
    const user = userEvent.setup()
    const sent: unknown[] = []
    const { drawing } = await openWithArrow(sent)
    const pointingTowardsTo = rotation()
    expect(wouldPrompt()).toBe(false)

    await clickOn(drawing, shotMiddle(1))

    expect(
      within(panel()).getByRole('radio', {
        name: 'Points towards Station 3.2',
      }),
    ).toBeChecked()
    await user.click(
      within(panel()).getByRole('radio', {
        name: 'Points towards Station 3.1',
      }),
    )
    expect(rotation()).toBeCloseTo((pointingTowardsTo + 180) % 360)
    expect(wouldPrompt()).toBe(true)
    await user.click(within(panel()).getByRole('combobox', { name: 'Colour' }))
    await user.click(screen.getByRole('option', { name: 'Blue' }))
    expect(arrows()[0]).toHaveAttribute('data-colour', 'blue')
    await fill(user, within(panel()).getByLabelText('Note'), 'Exit 200m')

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(inMapMode()).toBe(true)
    await user.pointer({ target: drawing, coords: shotMiddle(1) })
    expect(
      screen.getByText(
        'Blue arrow · Shot 3.2 · Points towards Station 3.1 · Exit 200m',
      ),
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Save segment' }))

    expect(sent).toMatchObject([
      {
        shots: [
          { id: 201, lineMarkers: [] },
          {
            id: 202,
            lineMarkers: [
              {
                id: 301,
                position: 0.5,
                direction: 'towardsFrom',
                colour: 'blue',
                note: 'Exit 200m',
              },
            ],
          },
        ],
      },
    ])
  })

  it('removes it from its panel without asking, and saves the segment without it', async () => {
    const user = userEvent.setup()
    const sent: unknown[] = []
    const { drawing } = await openWithArrow(sent)

    await clickOn(drawing, shotMiddle(1))
    await user.click(within(panel()).getByRole('button', { name: 'Remove' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(arrows()).toHaveLength(0)
    expect(wouldPrompt()).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Save segment' }))
    expect(sent).toMatchObject([
      {
        shots: [
          { id: 201, lineMarkers: [] },
          { id: 202, lineMarkers: [] },
        ],
      },
    ])
  })

  it('closes its panel when a narrowed screen drops to edit mode, where the small segment map reports the shot under the arrow', async () => {
    const user = userEvent.setup()
    const { width, drawing } = await openWithArrow()
    await clickOn(drawing, shotMiddle(1))
    expect(panel()).toBeInTheDocument()

    width.resize(1000)

    expect(inEditMode()).toBe(true)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(arrows()).toHaveLength(1)
    await user.pointer({ target: mapDrawing(3), coords: shotMiddle(1) })
    expect(
      screen.getByText('Shot 3.2 · Jump shot · 8.13 m · 359.5°'),
    ).toBeVisible()
  })
})
