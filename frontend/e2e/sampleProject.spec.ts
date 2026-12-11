import { test, expect, openSegmentEntry, sessionStorageEntry } from './fixtures'
import { webUrl } from './urls'

// A user of their own, who has done nothing yet, so the sample project is their only one.
test.use({
  storageState: {
    cookies: [],
    origins: [
      {
        origin: webUrl,
        localStorage: [sessionStorageEntry(`Sample Viewer ${Date.now()}`)],
      },
    ],
  },
})

test('a new user finds the sample project and opens one of its segments', async ({
  page,
}) => {
  await page.goto('/')

  await page.getByRole('link', { name: 'Sample: Crystal Cave' }).click()
  await expect(
    page.getByRole('heading', { name: 'Sample: Crystal Cave', exact: true }),
  ).toBeVisible()
  const segments = page
    .getByRole('list', { name: 'Segments' })
    .getByRole('listitem')
  await expect(segments).toHaveCount(3)
  await expect(segments.nth(2)).toContainText('Segment 1 · Main line upstream')
  await expect(segments.nth(2)).toContainText(
    '2026-03-14 · 7 stations · 65.5 m',
  )

  await openSegmentEntry(page, segments.nth(2).getByRole('link'), 'edit')

  await expect(
    page.getByRole('heading', { name: 'Segment 1', exact: true }),
  ).toBeVisible()
  await expect(page.getByLabel('Station 1.0 depth (m)')).toHaveValue('16')
  await expect(page.getByLabel('Station 1.0 note')).toHaveValue(
    'Tie-off at the T',
  )
  await expect(page.getByLabel('Shot 1.4 distance (m)')).toHaveValue('11.5')
  await expect(page.getByLabel('Shot 1.4 note')).toHaveValue('restriction')
})
