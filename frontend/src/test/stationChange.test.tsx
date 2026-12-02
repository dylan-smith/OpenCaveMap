import {
  act,
  screen,
  waitForElementToBeRemoved,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../auth/session'
import { renderAt } from './renderAt'
import { mockApi } from './segmentFixtures'

vi.mock('../telemetry', () => ({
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

describe('asking before inserting or removing a station', () => {
  // Saved segment 3 has stations 3.0 to 3.2, joined by shots 3.1 and 3.2.
  async function openSavedSegment() {
    renderAt('/projects/7/segments/12')
    return screen.findByRole('heading', { name: 'Segment 3' })
  }

  async function press(button: string) {
    await userEvent.click(screen.getByRole('button', { name: button }))
  }

  function stationCount() {
    return screen.getAllByLabelText(/^Station \d+\.\d+ depth/).length
  }

  const flagged =
    'It will be flagged so you can check its distance and azimuth.'

  it.each([
    [
      'inserting after a station with a shot leaving it',
      'Insert station after Station 3.0',
      'Insert a station after Station 3.0?',
      [
        'A new station will be added after Station 3.0, with a new shot from Station 3.0 to it.',
        `Shot 3.1, which runs from Station 3.0 to Station 3.1, will run from the new station to Station 3.1 instead. ${flagged}`,
        'The stations and shots after the new ones will be renumbered.',
      ],
    ],
    [
      'inserting after the last station',
      'Insert station after Station 3.2',
      'Insert a station after Station 3.2?',
      [
        'A new station will be added after Station 3.2, with a new shot from Station 3.2 to it.',
      ],
    ],
    [
      'removing a station in the middle',
      'Remove Station 3.1',
      'Remove Station 3.1?',
      [
        'Station 3.1 will be removed, and so will Shot 3.1, the shot from Station 3.0 to it.',
        `Shot 3.2, which runs from Station 3.1 to Station 3.2, will run from Station 3.0 to Station 3.2 instead. ${flagged}`,
        'The stations and shots after them will be renumbered.',
      ],
    ],
    [
      'removing the first station',
      'Remove Station 3.0',
      'Remove Station 3.0?',
      [
        'Station 3.0 will be removed, and so will Shot 3.1, the shot from it to Station 3.1.',
        'The stations and shots after them will be renumbered.',
      ],
    ],
    [
      'removing the last station',
      'Remove Station 3.2',
      'Remove Station 3.2?',
      [
        'Station 3.2 will be removed, and so will Shot 3.2, the shot from Station 3.1 to it.',
      ],
    ],
  ])(
    'says what %s will do, and changes nothing until it is confirmed',
    async (_change, button, title, effects) => {
      mockApi()
      await openSavedSegment()

      await press(button)

      const dialog = screen.getByRole('dialog', { name: title })
      expect(dialog).toHaveAccessibleDescription(effects.join(' '))
      expect(
        within(dialog)
          .getAllByRole('paragraph')
          .map((paragraph) => paragraph.textContent),
      ).toEqual(effects)
      expect(stationCount()).toBe(3)
    },
  )

  it.each([
    ['Insert station after Station 3.0', 'Insert station'],
    ['Remove Station 3.1', 'Remove station'],
  ])(
    'starts on Cancel after %s, with a button named for the change',
    async (button, confirm) => {
      mockApi()
      await openSavedSegment()

      await press(button)

      const dialog = within(screen.getByRole('dialog'))
      expect(dialog.getByRole('button', { name: 'Cancel' })).toHaveFocus()
      expect(dialog.getByRole('button', { name: confirm })).toBeInTheDocument()
    },
  )

  it.each([['Insert station after Station 3.0'], ['Remove Station 3.1']])(
    'leaves the segment as it was on Cancel after %s, and goes back to the button',
    async (button) => {
      mockApi()
      await openSavedSegment()

      await press(button)
      await userEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', {
          name: 'Cancel',
        }),
      )
      await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))

      expect(stationCount()).toBe(3)
      expect(screen.getByLabelText('Station 3.1 depth (m)')).toHaveValue(
        '12.35',
      )
      expect(screen.queryByText(/Check this shot/)).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: button })).toHaveFocus()
    },
  )

  it('cancels on Escape', async () => {
    mockApi()
    await openSavedSegment()

    await press('Remove Station 3.1')
    await userEvent.keyboard('{Escape}')
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))

    expect(stationCount()).toBe(3)
  })

  it('asks about the latest button pressed, in the labels the rows have by then', async () => {
    mockApi()
    await openSavedSegment()

    await press('Insert station after Station 3.0')
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Insert station',
      }),
    )
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))
    await press('Remove Station 3.2')

    expect(
      screen.getByRole('dialog', { name: 'Remove Station 3.2?' }),
    ).toHaveAccessibleDescription(
      [
        'Station 3.2 will be removed, and so will Shot 3.2, the shot from Station 3.1 to it.',
        `Shot 3.3, which runs from Station 3.2 to Station 3.3, will run from Station 3.1 to Station 3.3 instead. ${flagged}`,
        'The stations and shots after them will be renumbered.',
      ].join(' '),
    )
  })
})
