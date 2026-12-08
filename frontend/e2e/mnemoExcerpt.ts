import type { FileChooser, Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'

// A Mnemo file of four recordings cut from a real one, which the backend's tests read too. Three have shots, so the
// import screen lists three.
export const mnemoExcerptPath = fileURLToPath(
  new URL(
    '../../backend/OpenCaveMap.Api.Tests/MnemoExcerpt.dmp',
    import.meta.url,
  ),
)

// Picks a file in the file picker that a project page's Import from Mnemo button opens, which opens the import screen.
export async function importFromMnemo(
  page: Page,
  file: Parameters<FileChooser['setFiles']>[0] = mnemoExcerptPath,
) {
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Import from Mnemo' }).click()
  await (await chooser).setFiles(file)
}
