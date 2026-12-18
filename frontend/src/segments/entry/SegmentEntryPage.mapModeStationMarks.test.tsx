import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../auth/session'
import { jsonResponse } from '../../test/mockFetch'
import {
  inEditMode,
  inMapMode,
  mockApi,
  openSavedSegment,
  savedSegment,
  segmentInOpenWater,
  smallMap,
  wideScreen,
  wouldPrompt,
} from '../fixtures'
import {
  draggableDrawing,
  mapDrawing,
  moved,
  openWaterDiscs,
  openZoomedSegment,
  shifted,
  stationAt,
  stations,
  stationLabels,
} from '../map/fixtures'
import { stationReach } from '../map/pointerTarget'
import { highlightedRows, row } from './fixtures'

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

const stationMenu = () => screen.getByRole('menu', { name: 'Station 3.1' })

async function clickOn(at: { clientX: number; clientY: number }) {
  const user = userEvent.setup()
  await user.pointer({ keys: '[MouseLeft]', target: mapDrawing(3), coords: at })
}

describe('marking a station from its menu on the segment map in map mode', () => {
  it('marks a clicked station in open water as a T, drawing its "T" at once, opens its menu from a click on the "T", highlighting both, and unmarks it', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi({ saved: segmentInOpenWater() })
    await openSavedSegment()

    await clickOn(stationAt(1))
    await user.click(
      within(stationMenu()).getByRole('menuitem', { name: 'Mark as T' }),
    )

    expect(screen.queryByRole('menu')).toBeNull()
    expect(stationLabels()).toHaveLength(1)
    expect(wouldPrompt()).toBe(true)
    // Outside the open-water disc, out of reach of the station's dot, so only the "T" finds the station. The drawing
    // is shown at its own size at the page's corner, so its units are the page's.
    const [label] = stationLabels()
    const station = stationAt(1)
    expect(
      Math.hypot(label.x - station.clientX, label.y - station.clientY),
    ).toBeGreaterThan(stationReach)
    await clickOn({ clientX: label.x, clientY: label.y })
    expect(highlightedRows()).toEqual(['Station 3.1'])
    expect(screen.getByTestId('segment-map-station-label')).toHaveAttribute(
      'data-highlighted',
    )
    await user.click(
      within(stationMenu()).getByRole('menuitem', { name: 'Unmark as T' }),
    )
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())

    expect(stationLabels()).toEqual([])
    expect(openWaterDiscs()).toEqual([stationAt(1)])
  })

  it('opens a menu on a clicked station, with open water, end of line and T in order, marks it in open water, drawing its disc at once, offers to unmark it then, and saves it so', async () => {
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
    expect(menuItems(menu)).toEqual([
      'Mark as open water',
      'Mark as end of line',
      'Mark as T',
    ])
    expect(highlightedRows()).toEqual(['Station 3.1'])
    await user.click(
      within(menu).getByRole('menuitem', { name: 'Mark as open water' }),
    )

    expect(screen.queryByRole('menu')).toBeNull()
    expect(openWaterDiscs()).toEqual([stationAt(1)])
    expect(wouldPrompt()).toBe(true)
    await clickOn(stationAt(1))
    expect(
      within(stationMenu()).getByRole('menuitem', {
        name: 'Unmark as open water',
      }),
    ).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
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

    await user.click(
      within(stationMenu()).getByRole('menuitem', {
        name: 'Unmark as open water',
      }),
    )

    expect(openWaterDiscs()).toEqual([])
    expect(inMapMode()).toBe(true)
  })

  it('marks a clicked station as an end of line in the dense list at once, offers to unmark it then, keeps open water beside it, and saves both', async () => {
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
    await user.click(
      within(stationMenu()).getByRole('menuitem', {
        name: 'Mark as end of line',
      }),
    )

    expect(screen.queryByRole('menu')).toBeNull()
    expect(row('Station 3.1')).toHaveTextContent('End of line')
    expect(row('Station 3.0')).not.toHaveTextContent('End of line')
    await clickOn(stationAt(1))
    expect(
      within(stationMenu()).getByRole('menuitem', {
        name: 'Unmark as end of line',
      }),
    ).toBeInTheDocument()
    await user.click(
      within(stationMenu()).getByRole('menuitem', {
        name: 'Mark as open water',
      }),
    )
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())

    expect(row('Station 3.1')).toHaveTextContent('Open water End of line')
    await user.click(screen.getByRole('button', { name: 'Save segment' }))
    expect(replaced).toMatchObject({
      stations: [
        { id: 101, openWater: false, stationType: 'none' },
        { id: 102, openWater: true, stationType: 'endOfLine' },
        { id: 103, openWater: false, stationType: 'none' },
      ],
    })
  })

  it('closes the menu when a narrowed screen drops to edit mode, and doesn’t open it again back in map mode', async () => {
    const user = userEvent.setup()
    const width = wideScreen()
    mockApi()
    await openSavedSegment()
    await clickOn(stationAt(1))
    expect(stationMenu()).toBeInTheDocument()

    width.resize(1000)

    expect(inEditMode()).toBe(true)
    expect(screen.queryByRole('menu')).toBeNull()
    width.resize(1280)
    await user.click(smallMap())
    await waitFor(() => expect(inMapMode()).toBe(true))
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
