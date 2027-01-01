import { describeFetchError } from '../api/errors'

export const unableToLoad = 'Unable to load the Admin page.'

// What the page says when its data, or whether the user is an admin, couldn't be loaded.
export function describeLoadError(error: unknown) {
  return describeFetchError(error, unableToLoad)
}
