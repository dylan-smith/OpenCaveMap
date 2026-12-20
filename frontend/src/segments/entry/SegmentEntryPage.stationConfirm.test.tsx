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
import { chooseRowAction, mockApi, savedSegment } from '../fixtures'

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
  let user: ReturnType<typeof userEvent.setup>
  beforeEach(() => {
    user = userEvent.setup()
  })

  // Saved segment 3 has stations 3.0 to 3.2, joined by shots 3.1 and 3.2.
  async function openSavedSegment() {
    renderAt('/projects/7/segments/12')
    return screen.findByRole('heading', { name: 'Segment 3' })
  }

  function stationCount() {
    return screen.getAllByLabelText(/^Station \d+\.\d+ depth/).length
  }

  const flagged =
    'It will be flagged so you can check its distance and azimuth.'

  // The words for each change are stationChangeWords' (see its tests). This checks that the dialog shows them.
  it('says what the change will do, and changes nothing until it is confirmed', async () => {
    mockApi()
    await openSavedSegment()

    await chooseRowAction('Station 3.1', 'Remove station')

    const effects = [
      'Station 3.1 will be removed, and so will Shot 3.1, the shot from Station 3.0 to it.',
      `Shot 3.2, which runs from Station 3.1 to Station 3.2, will run from Station 3.0 to Station 3.2 instead. ${flagged}`,
      'The stations and shots after them will be renumbered.',
    ]
    const dialog = screen.getByRole('dialog', { name: 'Remove Station 3.1?' })
    expect(dialog).toHaveAccessibleDescription(effects.join(' '))
    expect(
      within(dialog)
        .getAllByRole('paragraph')
        .map((paragraph) => paragraph.textContent),
    ).toEqual(effects)
    expect(stationCount()).toBe(3)
  })

  it('says which arrows will be removed with a shot', async () => {
    const segment = savedSegment()
    const arrow = {
      position: 0.5,
      direction: 'towardsTo',
      color: 'red',
      note: null,
    }
    mockApi({
      saved: {
        ...segment,
        shots: [
          {
            ...segment.shots[0],
            lineMarkers: [
              { id: 301, ...arrow },
              { id: 302, ...arrow },
            ],
          },
          segment.shots[1],
        ],
      },
    })
    await openSavedSegment()

    await chooseRowAction('Station 3.1', 'Remove station')

    expect(
      within(screen.getByRole('dialog', { name: 'Remove Station 3.1?' }))
        .getAllByRole('paragraph')
        .map((paragraph) => paragraph.textContent),
    ).toContain('The 2 arrows on Shot 3.1 will be removed.')
  })

  it('says which unsurveyed lines will be removed with a shot', async () => {
    const segment = savedSegment()
    mockApi({
      saved: {
        ...segment,
        shots: [
          {
            ...segment.shots[0],
            unsurveyedLines: [
              {
                id: 401,
                position: 0.5,
                offsetDistance: 3,
                offsetDirection: 90,
                direction: 45,
                note: null,
              },
            ],
          },
          segment.shots[1],
        ],
      },
    })
    await openSavedSegment()

    await chooseRowAction('Station 3.1', 'Remove station')

    expect(
      within(screen.getByRole('dialog', { name: 'Remove Station 3.1?' }))
        .getAllByRole('paragraph')
        .map((paragraph) => paragraph.textContent),
    ).toContain('The unsurveyed line off Shot 3.1 will be removed.')
  })

  it('says which connections will be removed with a station', async () => {
    const segment = savedSegment()
    mockApi({
      saved: {
        ...segment,
        stations: segment.stations.map((station, index) => ({
          ...station,
          connections:
            index === 1
              ? [{ stationId: 501, segmentNumber: 2, position: 0 }]
              : [],
        })),
      },
    })
    await openSavedSegment()

    await chooseRowAction('Station 3.1', 'Remove station')

    expect(
      within(screen.getByRole('dialog', { name: 'Remove Station 3.1?' }))
        .getAllByRole('paragraph')
        .map((paragraph) => paragraph.textContent),
    ).toContain('The connection to Station 2.0 will be removed.')
  })

  it.each([
    ['Station 3.0', 'Insert station'],
    ['Station 3.1', 'Remove station'],
  ])(
    'starts on Cancel after choosing from %s actions, with a button named for the change, %s',
    async (row, item) => {
      mockApi()
      await openSavedSegment()

      await chooseRowAction(row, item)

      const dialog = within(screen.getByRole('dialog'))
      expect(dialog.getByRole('button', { name: 'Cancel' })).toHaveFocus()
      expect(dialog.getByRole('button', { name: item })).toBeInTheDocument()
    },
  )

  it.each([
    ['Station 3.0', 'Insert station'],
    ['Station 3.1', 'Remove station'],
  ])(
    'leaves the segment as it was on Cancel after choosing from %s actions %s, and goes back to the ellipsis button',
    async (row, item) => {
      mockApi()
      await openSavedSegment()

      await chooseRowAction(row, item)
      await user.click(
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
      expect(
        screen.getByRole('button', { name: `${row} actions` }),
      ).toHaveFocus()
    },
  )

  it('cancels on Escape', async () => {
    mockApi()
    await openSavedSegment()

    await chooseRowAction('Station 3.1', 'Remove station')
    await user.keyboard('{Escape}')
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))

    expect(stationCount()).toBe(3)
  })

  it('asks about the latest item chosen, in the labels the rows have by then', async () => {
    mockApi()
    await openSavedSegment()

    await chooseRowAction('Station 3.0', 'Insert station')
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Insert station',
      }),
    )
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))
    await chooseRowAction('Station 3.2', 'Remove station')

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

  // Tab skips the rows' ellipsis buttons, so Alt+M in a station's depth opens its menu, where the arrows and Enter
  // choose an item.
  function focus(name: string) {
    act(() => screen.getByLabelText(name).focus())
  }

  const fromMenu = {
    insert: '{Alt>}m{/Alt}{ArrowDown}{ArrowDown}{ArrowDown}{Enter}',
    remove: '{Alt>}m{/Alt}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{Enter}',
  }

  async function confirmFromKeyboard(button: string) {
    await user.tab()
    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: button }),
    ).toHaveFocus()
    await user.keyboard('{Enter}')
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))
  }

  it.each([
    ['insert', 'Insert a station after Station 3.1?'],
    ['remove', 'Remove Station 3.1?'],
  ] as const)(
    "asks to %s from the menu Alt+M opens in a station's depth",
    async (action, title) => {
      mockApi()
      await openSavedSegment()
      focus('Station 3.1 depth (m)')

      await user.keyboard(fromMenu[action])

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

    await user.keyboard(fromMenu.insert)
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

    await user.keyboard(fromMenu.remove)
    await confirmFromKeyboard('Remove station')

    expect(stationCount()).toBe(2)
    expect(screen.getByLabelText('Station 3.0 depth (m)')).toHaveFocus()
  })

  it('goes back to the depth Alt+M was pressed in on Escape', async () => {
    mockApi()
    await openSavedSegment()
    focus('Station 3.1 depth (m)')

    await user.keyboard(`${fromMenu.remove}{Escape}`)
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))

    expect(stationCount()).toBe(3)
    expect(screen.getByLabelText('Station 3.1 depth (m)')).toHaveFocus()
  })

  it('starts on Cancel again when asked again while the last question fades out', async () => {
    mockApi()
    await openSavedSegment()
    focus('Station 3.1 depth (m)')

    await user.keyboard(`${fromMenu.remove}{Escape}${fromMenu.remove}`)

    expect(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Cancel',
      }),
    ).toHaveFocus()
  })
})
