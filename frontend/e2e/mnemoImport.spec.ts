import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './fixtures'
import { importFromMnemo } from './mnemoExcerpt'
import { projectsApiUrl } from './urls'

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

  test('imports every recording from a file, one with no date, and sees them listed after a reload', async ({
    page,
  }) => {
    await page.goto(`/projects/${projectId}`)
    await importFromMnemo(page)

    await page.getByRole('button', { name: 'Select all' }).click()
    await expect(
      page.getByRole('checkbox', { name: 'Import B01' }),
    ).toBeChecked()
    await expect(
      page.getByRole('checkbox', { name: 'Import B03' }),
    ).toBeChecked()
    await expect(
      page.getByRole('checkbox', { name: 'Import B52' }),
    ).toBeChecked()
    // The list alone: the Import button is still fading in from disabled, so its colours aren't yet its own.
    const results = await new AxeBuilder({ page }).include('table').analyze()
    expect(results.violations).toEqual([])

    await page.getByRole('button', { name: 'Import' }).last().click()

    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`))
    await page.reload()
    const segments = page
      .getByRole('list', { name: 'Segments' })
      .getByRole('listitem')
    await expect(segments).toHaveCount(3)
    // How each recording's readings are converted is in the API's RecordingConversionTests.
    await expect(segments.nth(0)).toContainText('Segment 3 · B52')
    await expect(segments.nth(0)).toContainText('2026-11-09')
    await expect(segments.nth(1)).toContainText('Segment 2 · B03')
    await expect(segments.nth(1)).toContainText('2026-03-06')
    await expect(segments.nth(2)).toContainText('Segment 1 · B01')
    await expect(segments.nth(2)).toContainText('No survey date')
  })

  // Only the browser's date field can tell a partly typed date from a blank one: jsdom's can't.
  test('refuses to import a ticked row whose date is partly typed', async ({
    page,
  }) => {
    await page.goto(`/projects/${projectId}`)
    await importFromMnemo(page)

    await page.getByLabel('Survey date of B01').click()
    await page.keyboard.type('11')
    await page.getByRole('checkbox', { name: 'Import B01' }).check()
    await page.getByRole('button', { name: 'Import' }).last().click()

    await expect(page.getByRole('row', { name: /B01/ })).toContainText(
      'Survey date must have a day, month and year, or be left blank.',
    )
    await expect(page).toHaveURL(/\/segments\/import$/)
  })
})
