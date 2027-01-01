import { apiBaseUrl } from '../config'
import { apiFetch } from '../api/client'

// What the app uses of the API's description of the signed-in user.
export type Me = {
  isAdmin: boolean
}

export async function getMe(): Promise<Me> {
  const response = await apiFetch(`${apiBaseUrl}/api/me`)
  if (!response.ok) {
    throw new Error('Unable to load the signed-in user.')
  }
  return (await response.json()) as Me
}
