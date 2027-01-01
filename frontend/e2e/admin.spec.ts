import { expectNoAxeViolations } from './axeScan'
import { test, expect, adminUserName, sessionStorageEntry } from './fixtures'
import { apiUrl, webUrl } from './urls'

test.use({
  storageState: {
    cookies: [],
    origins: [
      { origin: webUrl, localStorage: [sessionStorageEntry(adminUserName)] },
    ],
  },
})

test('an admin opens the Admin page and sees the users', async ({
  page,
  playwright,
}) => {
  // A user joins with their first request.
  const name = `Admin page tester ${Date.now()}`
  const usersApi = await playwright.request.newContext({
    extraHTTPHeaders: { Authorization: `Bearer test:${name}` },
  })
  expect((await usersApi.get(`${apiUrl}/api/me`)).ok()).toBe(true)
  await usersApi.dispose()

  await page.goto('/')
  await page.getByRole('link', { name: 'Admin' }).click()

  await expect(page.getByRole('heading', { name: 'Admin' })).toBeVisible()
  await expect(page.getByRole('cell', { name })).toBeVisible()
  await expect(
    page.getByRole('cell', { name: adminUserName, exact: true }),
  ).toBeVisible()

  await expectNoAxeViolations(page)
})
