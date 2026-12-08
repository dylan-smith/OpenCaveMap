// Thrown for a response the caller should show to the user as is, such as a 409 for a duplicate name.
export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

// fetch rejects with a TypeError when the API can't be reached at all, including while a deployment has
// it paused (see the deploy-backend job in ci.yml), so tell the user to retry rather than show a generic error.
export const unreachableMessage =
  "Can't reach OpenCaveMap right now. It may be updating, so try again in a minute."

export function describeFetchError(error: unknown, fallback: string) {
  if (error instanceof TypeError) {
    return unreachableMessage
  }
  return error instanceof ApiError ? error.message : fallback
}

// The body of the API's 400 for a request it refused: its messages, keyed by the camelCase path of the field each is
// about.
export type ValidationProblem = {
  errors?: Record<string, string[]>
}
