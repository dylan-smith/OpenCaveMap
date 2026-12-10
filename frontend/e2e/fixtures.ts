import {
  test as base,
  expect,
  type APIRequestContext,
  type Page,
} from '@playwright/test'
import { projectsApiUrl, webUrl } from './urls'

// The E2E backend has test sign-in turned on (see playwright.config.ts), so the tests sign in as a test user: pages
// start with the user's session saved, as if they'd signed in before, and API calls send the user's token.
export const e2eUserName = 'E2E User'

export const e2eToken = `test:${e2eUserName}`

// The session the frontend saves in localStorage (see src/auth/session.ts).
export function sessionStorageEntry(name: string, token = `test:${name}`) {
  return {
    name: 'opencavemap.session',
    value: JSON.stringify({ token, name, provider: 'test' }),
  }
}

export const test = base.extend({
  storageState: {
    cookies: [],
    origins: [
      {
        origin: webUrl,
        localStorage: [sessionStorageEntry(e2eUserName)],
      },
    ],
  },
  // Only the API calls the tests make themselves get the header, so the pages have to send the token on their own.
  request: async ({ playwright }, provide) => {
    const request = await playwright.request.newContext({
      extraHTTPHeaders: { Authorization: `Bearer ${e2eToken}` },
    })
    await provide(request)
    await request.dispose()
  },
})

// Deletes every project of the user the request is made as, including the sample project a new user is given. Made
// through the API, since deleting them in the UI races the page's initial load.
export async function deleteAllProjects(request: APIRequestContext) {
  const response = await request.get(projectsApiUrl)
  expect(response.ok()).toBe(true)
  for (const { id } of (await response.json()) as { id: number }[]) {
    expect((await request.delete(`${projectsApiUrl}/${id}`)).ok()).toBe(true)
  }
}

// A saved segment opens in map mode in a window as wide as the tests' 1280px one. This clicks its dense list, which
// switches the entry screen to edit mode, where the form is.
export async function editReadings(page: Page) {
  await page.getByRole('group', { name: 'Edit readings' }).click()
  await expect(page.getByLabel('Survey date')).toBeVisible()
}

export { expect }
