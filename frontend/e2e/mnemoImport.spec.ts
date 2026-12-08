import { fileURLToPath } from 'node:url'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './fixtures'
import { projectsApiUrl } from './urls'

// The excerpt the API's tests read: B01 with an unset clock, B03 and B52.
const excerpt = fileURLToPath(
  new URL(
    '../../backend/OpenCaveMap.Api.Tests/MnemoExcerpt.dmp',
    import.meta.url,
  ),
)

test.describe('Importing from Mnemo', () => {
  let projectId: number

  test.beforeEach(async ({ request }) => {
    const response = await request.post(projectsApiUrl, {
      data: { name: `Mnemo import project ${Date.now()}` },
    })
    expect(response.ok()).toBe(true)
    projectId = ((await response.json()) as { id: number }).id
  })

  test.afterEach(async ({ request }) => {
    await request.delete(`${projectsApiUrl}/${projectId}`)
  })

  test('imports two recordings from a file and sees them listed after a reload', async ({
    page,
  }) => {
    await page.goto(`/projects/${projectId}`)
    await page.getByRole('link', { name: 'Import from Mnemo' }).click()
    await page.getByLabel('Choose a Mnemo file').setInputFiles(excerpt)

    await page.getByRole('button', { name: 'Select all' }).click()
    await expect(
      page.getByRole('checkbox', { name: 'Import B01' }),
    ).toBeDisabled()
    await expect(
      page.getByRole('checkbox', { name: 'Import B03' }),
    ).toBeChecked()
    await expect(
      page.getByRole('checkbox', { name: 'Import B52' }),
    ).toBeChecked()
    // The list alone: the Import button is still fading in from disabled, so its colours aren't yet its own.
    const results = await new AxeBuilder({ page }).include('table').analyze()
    expect(results.violations).toEqual([])

    await page.getByRole('button', { name: 'Import' }).click()

    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`))
    await page.reload()
    const segments = page
      .getByRole('list', { name: 'Segments' })
      .getByRole('listitem')
    await expect(segments).toHaveCount(2)
    await expect(segments.nth(0)).toContainText('Segment 2 · B52')
    await expect(segments.nth(0)).toContainText('2026-11-09 · 2 stations')
    await expect(segments.nth(1)).toContainText('Segment 1 · B03')
    await expect(segments.nth(1)).toContainText(
      '2026-03-06 · 3 stations · 15.84 m',
    )

    await segments.nth(1).getByRole('link').click()
    await expect(page.getByLabel('Station 1.1 depth (m)')).toHaveValue('5.1')
    await expect(page.getByLabel('Shot 1.1 azimuth (°)')).toHaveValue('174.8')
  })
})
