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
import {
  mockApi,
  openNewSegment,
  removeStation,
  wideScreen,
  wouldPrompt,
} from '../fixtures'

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

// Saved segment 3 has stations 3.0 to 3.2, joined by shots 3.1 and 3.2.
async function openSavedSegment() {
  renderAt('/projects/7/segments/12')
  return screen.findByRole('heading', { name: 'Segment 3' })
}

// Map mode is told apart by what it shows: the dense list of readings, and no form.
function inMapMode() {
  return (
    screen.queryByRole('table', { name: 'Readings' }) !== null &&
    screen.queryByLabelText('Name') === null
  )
}

function inEditMode() {
  return (
    screen.queryByRole('table', { name: 'Readings' }) === null &&
    screen.queryByLabelText('Name') !== null
  )
}

const smallMap = () =>
  screen.getByRole('button', { name: 'Enlarge segment map' })

const denseList = () => screen.getByRole('group', { name: 'Edit readings' })

// Checks what each line of the dense list says: the label a screen reader hears for it, then its depth or distance,
// azimuth and note, under the columns' headings, which only a screen reader reads. On the screen, the label is a mark
// for its kind and the number alone, and a note is an icon.
function expectDenseLines(expected: string[][]) {
  const table = within(screen.getByRole('table', { name: 'Readings' }))
  expect(
    table.getAllByRole('columnheader').map((heading) => heading.textContent),
  ).toEqual(['Station or shot', 'Depth or distance', 'Azimuth', 'Note'])
  const rows = table.getAllByRole('row').slice(1)
  expect(rows).toHaveLength(expected.length)
  rows.forEach((row, index) => {
    const [label, ...cells] = expected[index]
    const header = within(row).getByRole('rowheader')
    expect(header).toHaveAccessibleName(label)
    expect(
      within(header).getByText(label.replace(/^(Station|Shot) /, '')),
    ).toBeInTheDocument()
    expect(
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(cells)
  })
}

describe('map mode on the segment entry screen', () => {
  it('opens a saved segment in map mode on a wide screen, with the large segment map and the dense list', async () => {
    wideScreen()
    mockApi()

    await openSavedSegment()

    expect(inMapMode()).toBe(true)
    expect(
      screen.getByRole('img', { name: 'Segment map of segment 3' }),
    ).toBeInTheDocument()
    expect(denseList()).toHaveTextContent('Click to edit')
    expect(
      screen.getByRole('link', { name: '← Back to project' }),
    ).toBeInTheDocument()
  })

  it('opens a new segment in edit mode on a wide screen, where the small segment map enlarges', async () => {
    wideScreen()
    mockApi()

    await openNewSegment()

    expect(inEditMode()).toBe(true)
    expect(smallMap()).toBeInTheDocument()
    expect(screen.getByText('Click to enlarge')).toBeInTheDocument()
  })

  it('opens a saved segment in edit mode on a narrow screen, where the small segment map is no control', async () => {
    mockApi()

    await openSavedSegment()

    expect(inEditMode()).toBe(true)
    expect(
      screen.queryByRole('button', { name: 'Enlarge segment map' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('Click to enlarge')).not.toBeInTheDocument()
  })

  it('switches to map mode on a click on the small segment map, and back to edit mode with nothing focused on a click on the dense list outside its rows', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openNewSegment()

    await user.click(smallMap())
    expect(inMapMode()).toBe(true)

    await user.click(screen.getByText('Click to edit'))
    expect(inEditMode()).toBe(true)
    expect(document.body).toHaveFocus()
  })

  it("lands on a station's depth when its row's mark and number in the dense list are clicked", async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()

    await user.click(
      within(screen.getByRole('rowheader', { name: 'Station 3.1' })).getByText(
        '3.1',
      ),
    )

    expect(screen.getByLabelText('Station 3.1 depth (m)')).toHaveFocus()
  })

  it("lands on a shot's distance when a reading on its row in the dense list is clicked", async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()

    await user.click(screen.getByText('8.13 m'))

    expect(screen.getByLabelText('Shot 3.2 distance (m)')).toHaveFocus()
  })

  it('stays in map mode, with the text selected, when a click on the dense list ends a drag that selects text', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()
    const reading = screen.getByText('8.13 m')
    const noteIcon = within(
      screen.getByRole('row', { name: /^Shot 3\.2/ }),
    ).getByTestId('note-icon')

    // Once ending on the reading itself, and once on the note icon beside it, which pins no note.
    for (const end of [reading, noteIcon]) {
      await user.pointer([
        { keys: '[MouseLeft>]', target: reading, offset: 0 },
        { target: reading, offset: 4 },
        { keys: '[/MouseLeft]', target: end },
      ])

      expect(inMapMode()).toBe(true)
      expect(document.getSelection()?.toString()).toBe('8.13')
    }
    await user.unhover(noteIcon)
    expect(
      screen.queryByRole('tooltip', { hidden: true }),
    ).not.toBeInTheDocument()
  })

  it('does nothing on a click on the large segment map', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()

    await user.click(
      screen.getByRole('img', { name: 'Segment map of segment 3' }),
    )

    expect(inMapMode()).toBe(true)
  })

  it('switches with Enter or Space on the small segment map and the dense list, and with Escape in map mode', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openNewSegment()

    // Each is the Tab stop after the link back, and before the form.
    screen.getByRole('link', { name: '← Back to project' }).focus()
    await user.tab()
    expect(smallMap()).toHaveFocus()
    await user.tab()
    expect(screen.getByLabelText('Survey date')).toHaveFocus()
    smallMap().focus()
    await user.keyboard('{Enter}')
    expect(inMapMode()).toBe(true)

    screen.getByRole('link', { name: '← Back to project' }).focus()
    await user.tab()
    expect(denseList()).toHaveFocus()
    await user.keyboard(' ')
    expect(inEditMode()).toBe(true)

    smallMap().focus()
    await user.keyboard(' ')
    expect(inMapMode()).toBe(true)
    await user.keyboard('{Escape}')
    expect(inEditMode()).toBe(true)
  })

  it('lists each station and shot as typed, and the survey date and name on a line above, with the segment note as an icon', async () => {
    wideScreen()
    mockApi()

    await openSavedSegment()

    expectDenseLines([
      ['Station 3.0', '3 m', '', 'Line arrow'],
      ['Shot 3.1', '30 m', '45°', ''],
      ['Station 3.1', '12.35 m', '', ''],
      ['Shot 3.2', '8.13 m', '359.5°', 'Restriction'],
      ['Station 3.2', '7 m', '', ''],
    ])
    // Cut to fit their lines, with the full text shown under the pointer, which names a reading.
    expect(screen.getByText('8.13 m')).toHaveAttribute(
      'title',
      'Distance: 8.13 m',
    )
    const dateAndName = screen.getByText('2026-11-21 · Side passage')
    expect(dateAndName).toHaveAttribute('title', '2026-11-21 · Side passage')
    // A screen reader reads the segment note after them, and the screen shows the same icon as a row's note.
    const line = within(denseList()).getAllByRole('paragraph')[1]
    expect(line).toContainElement(dateAndName)
    expect(line).toContainElement(screen.getByText('Segment note: Silty'))
    expect(within(line).getByTestId('note-icon')).toBeInTheDocument()
  })

  it('marks a row with a note by an icon that shows the note on hover, and on a click that stays in map mode', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()
    const rows = within(screen.getByRole('table', { name: 'Readings' }))
      .getAllByRole('row')
      .slice(1)
    // Only Station 3.0 and Shot 3.2 have notes.
    expect(
      rows.map((row) => within(row).queryAllByTestId('note-icon').length),
    ).toEqual([1, 0, 0, 1, 0])
    const icon = within(rows[3]).getByTestId('note-icon')
    // The tooltip is hidden from screen readers, which read the note in its cell.
    const tooltip = () => screen.queryByRole('tooltip', { hidden: true })

    await user.hover(icon)
    expect(
      await screen.findByRole('tooltip', { hidden: true }),
    ).toHaveTextContent('Restriction')
    await user.unhover(icon)
    await waitForElementToBeRemoved(tooltip)

    await user.click(icon)
    expect(inMapMode()).toBe(true)
    await user.unhover(icon)
    expect(tooltip()).toHaveTextContent('Restriction')
    await user.click(icon)
    await waitForElementToBeRemoved(tooltip)

    // With the note shown, a click on a reading on the same row still lands on the row's field.
    await user.click(icon)
    await user.click(within(rows[3]).getByText('8.13 m'))
    expect(screen.getByLabelText('Shot 3.2 distance (m)')).toHaveFocus()
  })

  it('stays in map mode on a click on the segment note icon, and opens edit mode at the top on a click on the date and name beside it', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()
    const icon = within(
      within(denseList()).getAllByRole('paragraph')[1],
    ).getByTestId('note-icon')

    // The click pins the note, so it stays once the pointer leaves.
    await user.click(icon)
    await user.unhover(icon)
    expect(inMapMode()).toBe(true)
    expect(screen.getByRole('tooltip', { hidden: true })).toHaveTextContent(
      'Silty',
    )

    await user.click(screen.getByText('2026-11-21 · Side passage'))
    expect(inEditMode()).toBe(true)
    expect(document.body).toHaveFocus()
  })

  it('leaves out the marks on flagged shots and the messages from a refused save', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openSavedSegment()
    await user.click(denseList())
    await removeStation('Station 3.1')
    await user.click(screen.getByRole('button', { name: 'Save segment' }))
    expect(screen.getByText(/can't be saved/)).toBeInTheDocument()

    await user.click(smallMap())

    expect(inMapMode()).toBe(true)
    expect(screen.queryByText(/can't be saved/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Check this shot/)).not.toBeInTheDocument()
  })

  it('shows edit mode once the screen is narrowed, and stays in it when the screen is widened again', async () => {
    const width = wideScreen()
    mockApi()
    await openSavedSegment()

    width.resize(1000)
    expect(inEditMode()).toBe(true)
    expect(
      screen.queryByRole('button', { name: 'Enlarge segment map' }),
    ).not.toBeInTheDocument()

    width.resize(1280)
    expect(inEditMode()).toBe(true)
    expect(smallMap()).toBeInTheDocument()
  })

  it('draws and lists unsaved changes, keeps them in the form after switching back, and warns before leaving', async () => {
    const user = userEvent.setup()
    wideScreen()
    mockApi()
    await openNewSegment()
    await user.type(screen.getByLabelText('Station 4.0 depth (m)'), '3')
    await user.type(screen.getByLabelText('Shot 4.1 distance (m)'), '10')
    await user.type(screen.getByLabelText('Shot 4.1 azimuth (°)'), '090')
    await user.type(screen.getByLabelText('Station 4.1 depth (m)'), '5')

    await user.click(smallMap())
    expectDenseLines([
      ['Station 4.0', '3 m', '', ''],
      ['Shot 4.1', '10 m', '090°', ''],
      ['Station 4.1', '5 m', '', ''],
    ])
    // No note on the segment or its rows, so no icon.
    expect(screen.queryAllByTestId('note-icon')).toHaveLength(0)
    expect(
      within(
        screen.getByRole('img', { name: 'Segment map of segment 4' }),
      ).getAllByTestId('segment-map-shot'),
    ).toHaveLength(1)
    expect(wouldPrompt()).toBe(true)
    await user.click(screen.getByRole('link', { name: '← Back to project' }))
    expect(
      screen.getByRole('dialog', { name: 'Leave without saving?' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Stay' }))
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))

    await user.click(denseList())
    expect(screen.getByLabelText('Shot 4.1 azimuth (°)')).toHaveValue('090')
  })
})
