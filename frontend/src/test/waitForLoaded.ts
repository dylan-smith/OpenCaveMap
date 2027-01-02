import { screen, waitFor } from '@testing-library/react'
import { expect } from 'vitest'

// Waits until the page shows no loading spinner.
export async function waitForLoaded() {
  await waitFor(() => {
    expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument()
  })
}
