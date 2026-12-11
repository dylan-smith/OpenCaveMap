import { screen, within } from '@testing-library/react'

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
