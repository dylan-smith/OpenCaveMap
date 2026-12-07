import { screen, waitFor } from '@testing-library/react'
import { expect } from 'vitest'

export async function waitForLoaded() {
  await waitFor(() => {
    expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument()
  })
}
