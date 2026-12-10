import { expect, test } from '@playwright/test'

// Plan item 784 (its pair cards stepped aside in item 851, the portraits carry the rules): a new pick steps into the stall within 500 ms, greets in the stall's
// bubble, and Cath's line changes.
test('setup pair cards at 1440x900', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'the desktop stall')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await expect(page.getByRole('heading', { name: 'Quick Game' })).toBeVisible()
  // Plan item 851: each portrait card now carries its power's rule, so the pair cards under the pins step aside at D.
  await expect(page.locator('[data-pair-cards]')).toBeHidden()
  await page.waitForTimeout(500)
  // swap Tomas for Ines: her card and figure arrive, and Cath's line changes
  const says = page.locator('.setup-cath-says .says-pick')
  const before = await says.textContent()
  await page.locator('.producer-card[data-producer="tomas"]').click()
  await expect(page.locator('.producer-card[data-seat]')).toHaveCount(1)
  await page.locator('.producer-card[data-producer="ines"]').click()
  const t0 = Date.now()
  await expect(page.locator('.setup-stall-pair .stall-pair-fig[data-producer="ines"]')).toBeVisible({ timeout: 500 })
  expect(Date.now() - t0).toBeLessThan(500)
  await expect(says).not.toHaveText(before!)
  // she greets in the stall's bubble, then Cath has her say again
  await expect(page.locator('.setup-cath-says .says-hello')).toContainText('Ines')
  await expect(page.locator('.setup-cath-says .says-hello')).toHaveCount(0, { timeout: 4000 })
})

// Plan item 970: a phone of 800 px or more shows them on step 1, one line each under the four producers; a shorter
// phone (375x667) leaves them to the cards' power stamps.
test('setup pair cards: on a tall phone, step 1 lists one per picked producer', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'phone layout')
  await page.goto('/')
  await page.getByText('Quick Game').click()
  const cards = page.locator('[data-pair-cards] .pair-card')
  await expect(cards).toHaveCount(2)
  await expect(cards.first()).toBeVisible()
  await expect(cards.first()).toContainText("Mara's Injunction")
  const start = await page.locator('.setup-start').boundingBox()
  const last = await cards.last().boundingBox()
  expect(last!.y + last!.height).toBeLessThanOrEqual(start!.y)
})

test('setup pair cards: hidden on a short desktop and a short phone', async ({ page }, testInfo) => {
  if (testInfo.project.name === 'desktop-chromium') await page.setViewportSize({ width: 1280, height: 800 })
  else if (testInfo.project.name === 'phone') await page.setViewportSize({ width: 375, height: 667 })
  else test.skip(true, 'desktop or phone')
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await expect(page.getByRole('heading', { name: 'Quick Game' })).toBeVisible()
  await expect(page.locator('[data-pair-cards]')).toBeHidden()
})
