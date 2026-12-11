import {
  act,
  screen,
  waitForElementToBeRemoved,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { renderAt } from '../../test/renderAt'
import { mockApi, openNewSegment } from '../fixtures'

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

describe('asking before inserting or removing a station', () => {
  // Saved segment 3 has stations 3.0 to 3.2, joined by shots 3.1 and 3.2.
  async function openSavedSegment() {
    renderAt('/projects/7/segments/12')
    return screen.findByRole('heading', { name: 'Segment 3' })
  }

  async function press(button: string) {
    await userEvent.setup().click(screen.getByRole('button', { name: button }))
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
      await userEvent.setup().click(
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
    await userEvent.setup().keyboard('{Escape}')
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))

    expect(stationCount()).toBe(3)
  })

  it('asks about the latest button pressed, in the labels the rows have by then', async () => {
    mockApi()
    await openSavedSegment()

    await press('Insert station after Station 3.0')
    await userEvent.setup().click(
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

  // Tab skips the rows' buttons, so Alt+I and Alt+R in a station's depth press them.
  function focus(name: string) {
    act(() => screen.getByLabelText(name).focus())
  }

  async function confirmFromKeyboard(button: string) {
    await userEvent.setup().tab()
    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: button }),
    ).toHaveFocus()
    await userEvent.setup().keyboard('{Enter}')
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))
  }

  it('names the keys that insert and remove a station', async () => {
    mockApi()
    await openSavedSegment()

    expect(
      screen.getByText(
        /Alt\+I inserts a station after it and Alt\+R removes the station/,
      ),
    ).toBeInTheDocument()
  })

  it.each([
    ['Alt+I', 'i', 'Insert a station after Station 3.1?'],
    ['Alt+R', 'r', 'Remove Station 3.1?'],
  ])(
    "asks with %s in a station's depth, as the row's button does",
    async (_keys, key, title) => {
      mockApi()
      await openSavedSegment()
      focus('Station 3.1 depth (m)')

      await userEvent.setup().keyboard(`{Alt>}${key}{/Alt}`)

      const dialog = screen.getByRole('dialog', { name: title })
      expect(
        within(dialog).getByRole('button', { name: 'Cancel' }),
      ).toHaveFocus()
      expect(stationCount()).toBe(3)
      expect(screen.getByLabelText('Station 3.1 depth (m)')).toHaveValue(
        '12.35',
      )
    },
  )

  it("inserts a station from the keyboard alone, and moves to the new shot's distance", async () => {
    mockApi()
    await openSavedSegment()
    focus('Station 3.0 depth (m)')

    await userEvent.setup().keyboard('{Alt>}i{/Alt}')
    await confirmFromKeyboard('Insert station')

    expect(stationCount()).toBe(4)
    const distance = screen.getByLabelText('Shot 3.1 distance (m)')
    expect(distance).toHaveValue('')
    expect(distance).toHaveFocus()
  })

  it('removes a station from the keyboard alone, and moves to the depth of the station before it', async () => {
    mockApi()
    await openSavedSegment()
    focus('Station 3.1 depth (m)')

    await userEvent.setup().keyboard('{Alt>}r{/Alt}')
    await confirmFromKeyboard('Remove station')

    expect(stationCount()).toBe(2)
    expect(screen.getByLabelText('Station 3.0 depth (m)')).toHaveFocus()
  })

  it('goes back to the depth the keys were pressed in on Escape', async () => {
    mockApi()
    await openSavedSegment()
    focus('Station 3.1 depth (m)')

    await userEvent.setup().keyboard('{Alt>}r{/Alt}{Escape}')
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))

    expect(stationCount()).toBe(3)
    expect(screen.getByLabelText('Station 3.1 depth (m)')).toHaveFocus()
  })

  it('starts on Cancel again when asked again while the last question fades out', async () => {
    mockApi()
    await openSavedSegment()
    focus('Station 3.1 depth (m)')

    await userEvent.setup().keyboard('{Alt>}r{/Alt}{Escape}{Alt>}r{/Alt}')

    expect(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Cancel',
      }),
    ).toHaveFocus()
  })

  it('does nothing for Alt+R while only two stations remain', async () => {
    mockApi()
    await openNewSegment()
    focus('Station 4.0 depth (m)')

    await userEvent.setup().keyboard('{Alt>}r{/Alt}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(stationCount()).toBe(2)
  })

  // A note keeps Alt with a letter, which can type an accented one, and a shot's row has no buttons to press.
  it.each([
    ['Station 3.1 note'],
    ['Shot 3.2 distance (m)'],
    ['Shot 3.2 azimuth (°)'],
  ])('leaves Alt+I and Alt+R alone in %s', async (name) => {
    mockApi()
    await openSavedSegment()
    focus(name)

    await userEvent.setup().keyboard('{Alt>}i{/Alt}{Alt>}r{/Alt}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByLabelText(name)).toHaveFocus()
  })
})
