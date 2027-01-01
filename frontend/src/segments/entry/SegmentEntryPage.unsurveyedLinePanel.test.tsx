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
  segmentWithLineOffShot,
  wideScreen,
  wouldPrompt,
} from '../fixtures'
import {
  mapDrawing,
  unsurveyedLineMiddle,
  unsurveyedLines,
} from '../map/fixtures'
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

// Saved segment 3, with an unsurveyed line off shot 3.2 with the note "Red line", in map mode on a wide screen unless
// narrow, where it stays in edit mode. Each saved segment sent is kept in sent.
async function openWithUnsurveyedLine({
  sent = [] as unknown[],
  narrow = false,
} = {}) {
  if (!narrow) {
    wideScreen()
  }
  mockApi({
    saved: segmentWithLineOffShot(),
    onReplace: (body) => {
      sent.push(body)
      return Promise.resolve(new Response(JSON.stringify(savedSegment())))
    },
  })
  renderAt('/projects/7/segments/12')
  await screen.findByRole('heading', { name: 'Segment 3' })
  return mapDrawing(3)
}

async function clickOn(
  drawing: HTMLElement,
  at: { clientX: number; clientY: number },
) {
  const user = userEvent.setup()
  await user.pointer({ keys: '[MouseLeft]', target: drawing, coords: at })
}

const tooltip = 'Unsurveyed line · 3 m off Shot 3.2 · heading 45° · Red line'

const panel = () =>
  screen.getByRole('dialog', { name: 'Unsurveyed line off Shot 3.2' })

describe('an unsurveyed line on the segment map in map mode', () => {
  it('opens its panel on a click, showing where it is as text, takes a note that is sent on save, and closes on Escape staying in map mode', async () => {
    const user = userEvent.setup()
    const sent: unknown[] = []
    const drawing = await openWithUnsurveyedLine({ sent })

    await user.pointer({ target: drawing, coords: unsurveyedLineMiddle() })
    expect(screen.getByText(tooltip)).toBeVisible()
    expect(highlightedRows()).toEqual(['Shot 3.2'])

    await clickOn(drawing, unsurveyedLineMiddle())

    expect(within(panel()).getByText('3 m off the surveyed line')).toBeVisible()
    expect(within(panel()).getByText('Heading 45°')).toBeVisible()
    expect(within(panel()).getByLabelText('Note')).toHaveValue('Red line')
    expect(wouldPrompt()).toBe(false)
    await fill(user, within(panel()).getByLabelText('Note'), 'Tight, goes down')
    expect(wouldPrompt()).toBe(true)

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(inMapMode()).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Save segment' }))

    expect(sent).toMatchObject([
      {
        shots: [
          { id: 201, unsurveyedLines: [] },
          {
            id: 202,
            unsurveyedLines: [
              {
                id: 401,
                position: 0.5,
                offsetDistance: 3,
                offsetDirection: 90,
                direction: 45,
                note: 'Tight, goes down',
              },
            ],
          },
        ],
      },
    ])
  })

  it('takes and saves as much of a pasted note as the API does', async () => {
    const user = userEvent.setup()
    const sent: unknown[] = []
    const drawing = await openWithUnsurveyedLine({ sent })
    await clickOn(drawing, unsurveyedLineMiddle())

    await fill(user, within(panel()).getByLabelText('Note'), 'x'.repeat(501))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await user.click(screen.getByRole('button', { name: 'Save segment' }))

    expect(sent).toMatchObject([
      { shots: [{}, { unsurveyedLines: [{ note: 'x'.repeat(500) }] }] },
    ])
  })

  it('removes it from its panel without asking, and saves the segment without it', async () => {
    const user = userEvent.setup()
    const sent: unknown[] = []
    const drawing = await openWithUnsurveyedLine({ sent })

    await clickOn(drawing, unsurveyedLineMiddle())
    await user.click(within(panel()).getByRole('button', { name: 'Remove' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(unsurveyedLines()).toHaveLength(0)
    expect(wouldPrompt()).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Save segment' }))
    expect(sent).toMatchObject([
      {
        shots: [
          { id: 201, unsurveyedLines: [] },
          { id: 202, unsurveyedLines: [] },
        ],
      },
    ])
  })
})

describe('an unsurveyed line on the segment map in edit mode', () => {
  it('is worded and highlights its shot when pointed at, and takes no click', async () => {
    const user = userEvent.setup()
    const drawing = await openWithUnsurveyedLine({ narrow: true })
    expect(inEditMode()).toBe(true)

    await user.pointer({ target: drawing, coords: unsurveyedLineMiddle() })
    expect(screen.getByText(tooltip)).toBeVisible()
    expect(highlightedRows()).toEqual(['Shot 3.2'])

    await clickOn(drawing, unsurveyedLineMiddle())

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(inEditMode()).toBe(true)
  })
})
