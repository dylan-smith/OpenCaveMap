import { vi } from 'vitest'

function urlOf(input: string | URL | Request) {
  return input instanceof Request ? input.url : input.toString()
}

// Replaces fetch with a handler that gets each request's URL and options. The app asks who is signed in on every page,
// so that is answered here, with a user who is an admin only if isAdmin says so.
export function mockFetch(
  handler: (url: string, init?: RequestInit) => Promise<Response>,
  { isAdmin = false } = {},
) {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation((input: string | URL | Request, init?: RequestInit) => {
      const url = urlOf(input)
      return url.endsWith('/api/me')
        ? Promise.resolve(
            jsonResponse({ displayName: null, email: null, isAdmin }),
          )
        : handler(url, init)
    })
}

// The requests the page has made, without the one asking who is signed in.
export function pageRequests() {
  return vi
    .mocked(fetch)
    .mock.calls.filter(([input]) => !urlOf(input).endsWith('/api/me'))
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

// fetch rejects like this when the API can't be reached at all.
export function unreachable(): Promise<Response> {
  throw new TypeError('Failed to fetch')
}

export const unreachableMessage =
  "Can't reach OpenCaveMap right now. It may be updating, so try again in a minute."
