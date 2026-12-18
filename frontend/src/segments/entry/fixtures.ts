import { screen, within } from '@testing-library/react'
import type userEvent from '@testing-library/user-event'
import { expect } from 'vitest'
import type { LineMarkerType } from '../api'
import {
  mockApi,
  openSavedSegment,
  savedSegment,
  wideScreen,
} from '../fixtures'
import { alongShot, mapDrawing } from '../map/fixtures'

// The station and shot rows, of the form in edit mode or the dense list in map mode, and the labels of the ones
// highlighted.
function rows() {
  return screen.getAllByTestId('segment-row')
}

export function row(label: string) {
  const found = rows().find((element) => within(element).queryByText(label))
  if (!found) {
    throw new Error(`No row ${label}`)
  }
  return found
}

export function highlightedRows() {
  return rows()
    .filter((element) => element.hasAttribute('data-highlighted'))
    .map((element) => within(element).getByText(/^(Station|Shot) /).textContent)
}

// Saved segment 3 in map mode, with shot 3.1's menu open where it was clicked, a quarter along it, which this returns.
// Each saved segment sent is kept in sent.
export async function openShotMenu(
  user: ReturnType<typeof userEvent.setup>,
  sent: unknown[] = [],
) {
  wideScreen()
  mockApi({
    onReplace: (body) => {
      sent.push(body)
      return Promise.resolve(new Response(JSON.stringify(savedSegment())))
    },
  })
  await openSavedSegment()
  const clicked = alongShot(0, 0.25)
  await user.pointer({
    keys: '[MouseLeft]',
    target: mapDrawing(3),
    coords: clicked,
  })
  return clicked
}

// The menu openShotMenu opens.
export const shotMenu = () => screen.getByRole('menu', { name: 'Shot 3.1' })

// What saving sends after a new line marker of this type is added from openShotMenu's menu and left as it starts: red,
// with no note and no direction, a quarter along shot 3.1.
export function sentWithNewLineMarker(type: LineMarkerType) {
  return [
    {
      shots: [
        {
          id: 201,
          lineMarkers: [
            {
              id: null,
              position: expect.closeTo(0.25) as number,
              type,
              direction: null,
              color: 'red',
              note: '',
            },
          ],
        },
        { id: 202, lineMarkers: [] },
      ],
    },
  ]
}
