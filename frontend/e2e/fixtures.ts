import {
  test as base,
  expect,
  type APIRequestContext,
  type Locator,
  type Page,
} from '@playwright/test'
import { projectsApiUrl, webUrl } from './urls'

// The E2E backend has test sign-in turned on (see playwright.config.ts), so the tests sign in as a test user: pages
// start with the user's session saved, as if they'd signed in before, and API calls send the user's token.
const e2eUserName = 'E2E User'

// The test user the backend's settings make an admin (see playwright.config.ts).
export const adminUserName = 'admin'

const e2eToken = `test:${e2eUserName}`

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

export type EntryMode = 'edit' | 'map'

// Opens a segment's entry screen in the given mode, and returns once it is in it. open is the address to go to, or a
// link to click. Which mode the screen opens in depends on the segment and the window (a saved segment opens in map
// mode in a window as wide as the tests' 1280px one, and a new one in edit mode), so a test names the mode it needs
// here, and this switches to it when the screen opened in the other, with a click on map mode's dense list or edit
// mode's small segment map. Map mode needs a wide window, and is waited for until its segment map fills its place: it is
// drawn at a size of its own until its box has been measured, and moves as it takes that size.
export async function openSegmentEntry(
  page: Page,
  open: string | Locator,
  mode: EntryMode,
) {
  if (typeof open === 'string') {
    await page.goto(open)
  } else {
    await open.click()
  }
  const editMode = page.getByLabel('Survey date')
  const mapMode = page.getByRole('group', { name: 'Edit readings' })
  await expect(editMode.or(mapMode)).toBeVisible()
  if (mode === 'edit' && (await mapMode.isVisible())) {
    await mapMode.click()
  } else if (mode === 'map' && (await editMode.isVisible())) {
    await page.getByRole('button', { name: 'Enlarge segment map' }).click()
  }
  await expect(mode === 'edit' ? editMode : mapMode).toBeVisible()
  if (mode === 'map') {
    const map = page.getByRole('img', { name: /^Segment map/ })
    await expect(async () => {
      const shown = (await map.boundingBox())!
      const drawn = (await map.getAttribute('viewBox'))!.split(' ').map(Number)
      expect(drawn[2]).toBeCloseTo(shown.width, 0)
      expect(drawn[3]).toBeCloseTo(shown.height, 0)
    }).toPass()
  }
}

export { expect }
