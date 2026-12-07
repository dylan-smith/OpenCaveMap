import { screen, waitFor } from '@testing-library/react'
import { expect } from 'vitest'
import { jsonResponse, mockFetch } from '../test/mockFetch'

// The project page also lists the project's segments, which ProjectSegments.test.tsx covers, so the tests of the app
// and its project pages answer that request with an empty list and leave every other request to the handler.
export function mockProjectFetch(
  handler: (url: string, init?: RequestInit) => Promise<Response>,
) {
  return mockFetch((url, init) =>
    /\/segments$/.test(url)
      ? Promise.resolve(jsonResponse([]))
      : handler(url, init),
  )
}

export async function waitForLoaded() {
  await waitFor(() => {
    expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument()
  })
}
