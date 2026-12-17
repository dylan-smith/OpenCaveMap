import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { jsonResponse } from '../../test/mockFetch'
import {
  inMapMode,
  mockApi,
  openSavedSegment,
  savedSegment,
  segmentInOpenWater,
  segmentWithArrow,
  wideScreen,
  wouldPrompt,
} from '../fixtures'
import {
  arrowAt,
  draggableDrawing,
  mapDrawing,
  moved,
  openWaterDiscs,
  openZoomedSegment,
  shifted,
  stationAt,
  stations,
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

// The wording of each item an open menu holds, in order.
const menuItems = (menu: HTMLElement) =>
  within(menu)
    .getAllByRole('menuitem')
    .map((item) => item.textContent)

async function clickOn(at: { clientX: number; clientY: number }) {
  const user = userEvent.setup()
  await user.pointer({ keys: '[MouseLeft]', target: mapDrawing(3), coords: at })
}

describe('marking a station as in open water from the segment map in map mode', () => {
  it('opens a menu on a clicked station, marks it, drawing its disc at once, and saves it so', async () => {
    const user = userEvent.setup()
    let replaced: unknown
    wideScreen()
    mockApi({
      onReplace: (body) => {
        replaced = body
        return Promise.resolve(jsonResponse(savedSegment()))
      },
    })
    await openSavedSegment()

    await clickOn(stationAt(1))

    const menu = screen.getByRole('menu', { name: 'Station 3.1' })
    expect(menuItems(menu)).toEqual(['Mark as open water'])
    expect(highlightedRows()).toEqual(['Station 3.1'])
    await user.click(
      within(menu).getByRole('menuitem', { name: 'Mark as open water' }),
    )

    expect(screen.queryByRole('menu')).toBeNull()
    expect(openWaterDiscs()).toEqual([stationAt(1)])
    expect(wouldPrompt()).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Save segment' }))
    expect(replaced).toMatchObject({
      stations: [
        { id: 101, openWater: false },
        { id: 102, openWater: true },
        { id: 103, openWater: false },
      ],
    })
  })

  it('offers to unmark a tapped station in open water, and removes its disc', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi({ saved: segmentInOpenWater() })
    await openSavedSegment()
    expect(openWaterDiscs()).toEqual([stationAt(1)])

    // A finger, which pans the segment map as it moves, held still: a tap.
    await user.pointer({
      keys: '[TouchA]',
      target: draggableDrawing(3),
      coords: stationAt(1),
    })

    const menu = screen.getByRole('menu', { name: 'Station 3.1' })
    expect(menuItems(menu)).toEqual(['Unmark as open water'])
    await user.click(
      within(menu).getByRole('menuitem', { name: 'Unmark as open water' }),
    )

    expect(openWaterDiscs()).toEqual([])
    expect(inMapMode()).toBe(true)
  })

  it('opens the panel of an arrow drawn over a station, not the station’s menu', async () => {
    const withArrow = segmentWithArrow()
    const [first, second] = withArrow.shots
    wideScreen()
    // The arrow at the far end of shot 3.2, on station 3.2.
    mockApi({
      saved: {
        ...withArrow,
        shots: [
          first,
          {
            ...second,
            lineMarkers: [{ ...second.lineMarkers[0], position: 1 }],
          },
        ],
      },
    })
    await openSavedSegment()
    expect(arrowAt()).toEqual(stationAt(2))

    await clickOn(arrowAt())

    expect(
      screen.getByRole('dialog', { name: 'Arrow on Shot 3.2' }),
    ).toBeVisible()
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('pans the zoomed segment map with a drag that starts on a station, and opens no menu', async () => {
    const user = userEvent.setup()
    await openZoomedSegment(user)
    const zoomed = stations()
    const station = stationAt(1)

    await user.pointer([
      { keys: '[MouseLeft>]', target: draggableDrawing(3), coords: station },
      { coords: moved(station, 20, -30) },
      { keys: '[/MouseLeft]' },
    ])

    expect(stations()).toEqual(shifted(zoomed, 20, -30))
    expect(screen.queryByRole('menu')).toBeNull()
  })
})
