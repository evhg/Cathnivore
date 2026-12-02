import { expect, type Page } from '@playwright/test'

/** Plan item 801: on an upright phone the result rises as a peek (the figures alone); this opens it for its buttons.
 *  A no-op where the result opens whole (D, landscape). */
export async function openResult(page: Page): Promise<void> {
  await expect(page.locator('#win-strip')).toBeVisible({ timeout: 10_000 })
  const more = page.locator('#strip-more')
  if ((await more.isVisible()) && (await more.getAttribute('aria-expanded')) === 'false') await more.click()
  await expect(page.locator('#win-strip[data-peek]')).toHaveCount(0)
}
