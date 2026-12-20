import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { postProject, postSegment } from './api'
import { expect, test } from './fixtures'
import { projectsApiUrl } from './urls'

// Chooses "Connect to…" on station 1.1, then picks station 2.0, all from the keyboard.
async function connect11To20(page: Page) {
  await page.getByRole('button', { name: 'Station 1.1' }).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('menuitem', { name: 'Connect to…' }).click()
  await page.getByRole('button', { name: 'Station 2.0' }).focus()
  await page.keyboard.press('Enter')
}

// Connecting two stations whose depths differ by more than 1 m, through the real API.
test.describe('Connecting stations whose depths differ', () => {
  let projectId: number

  test.beforeEach(async ({ request }) => {
    projectId = (
      await postProject(request, {
        name: `Project map depth difference test project ${Date.now()}`,
      })
    ).id
  })

  test.afterEach(async ({ request }) => {
    await request.delete(`${projectsApiUrl}/${projectId}`)
  })

  test('asks first, backs out with Escape, and connects them when the surveyor continues from the keyboard', async ({
    page,
    request,
  }) => {
    // Station 1.1 is at 6 m, and station 2.0 at 8 m.
    for (const [azimuth, depth] of [
      [90, 5],
      [0, 8],
    ]) {
      await postSegment(request, projectId, {
        surveyDate: '2026-11-21',
        unitSystem: 'metric',
        stations: [
          { depth, openWater: false, stationType: 'none' },
          { depth: depth + 1, openWater: false, stationType: 'none' },
        ],
        shots: [{ distance: 12, azimuth, type: 'permanent' }],
      })
    }

    await page.goto(`/projects/${projectId}/map`)
    const labels = page.getByTestId('project-map-point-label')
    await expect(page.getByTestId('segment-map-station')).toHaveCount(4)

    await connect11To20(page)
    const dialog = page.getByRole('dialog', { name: 'Connect these stations?' })
    await expect(dialog).toContainText("These stations' depths differ by 2 m.")
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(page.getByRole('status')).toHaveCount(0)

    await connect11To20(page)
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')

    await expect(labels).toHaveText(['1.1 / 2.0'])
    await expect(dialog).toHaveCount(0)
    await page.reload()
    await expect(labels).toHaveText(['1.1 / 2.0'])
  })
})
