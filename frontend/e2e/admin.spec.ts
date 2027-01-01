import { postProject } from './api'
import { expectNoAxeViolations } from './axeScan'
import { test, expect, adminUserName, sessionStorageEntry } from './fixtures'
import { webUrl } from './urls'

test.use({
  storageState: {
    cookies: [],
    origins: [
      { origin: webUrl, localStorage: [sessionStorageEntry(adminUserName)] },
    ],
  },
})

test('an admin opens the Admin page and sees what another user has made', async ({
  page,
  playwright,
}) => {
  const name = `Admin page tester ${Date.now()}`
  const usersApi = await playwright.request.newContext({
    extraHTTPHeaders: { Authorization: `Bearer test:${name}` },
  })
  await postProject(usersApi, { name: 'Blue Spring', unitSystem: 'imperial' })
  await usersApi.dispose()

  await page.goto('/')
  await page.getByRole('link', { name: 'Admin' }).click()

  await expect(page.getByRole('heading', { name: 'Admin' })).toBeVisible()
  const row = page
    .getByRole('row')
    .filter({ has: page.getByRole('cell', { name, exact: true }) })
  // From the project they added: their sample project is metric.
  await expect(
    row.getByRole('cell', { name: 'Imperial', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('cell', { name: adminUserName, exact: true }),
  ).toBeVisible()

  await expectNoAxeViolations(page)
})
