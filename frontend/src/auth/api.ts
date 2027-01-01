import { apiBaseUrl } from '../config'
import { apiFetch } from '../api/client'

// The signed-in user as the API describes them.
export type Me = {
  displayName: string | null
  email: string | null
  isAdmin: boolean
}

export async function getMe(): Promise<Me> {
  const response = await apiFetch(`${apiBaseUrl}/api/me`)
  if (!response.ok) {
    throw new Error('Unable to load the signed-in user.')
  }
  return (await response.json()) as Me
}
