import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

// The transitions and animations still running that will end: a dialog, menu or panel fading in or out, a button
// changing color. One that repeats without end, such as a spinner, is how the page looks and is left out.
function countMoving() {
  return document
    .getAnimations()
    .filter(
      (animation) =>
        animation.playState === 'running' &&
        Number.isFinite(animation.effect?.getComputedTiming().endTime),
    ).length
}

// Scans the page for accessibility violations once it has stopped moving. Colors measured part-way through a fade
// fail the contrast check, and a test's wait for a dialog or menu to be visible is over at the first frame of its
// fade. Every scan goes through here, so none has to wait for its own fade.
export async function axeScan(page: Page) {
  await expect.poll(() => page.evaluate(countMoving)).toBe(0)
  return new AxeBuilder({ page }).analyze()
}
