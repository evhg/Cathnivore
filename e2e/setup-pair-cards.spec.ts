import { expect, test } from '@playwright/test'

// Plan item 784: on a tall desktop the chosen pair's power cards fill the left column's foot under Cath's pins (it
// ended over bare cloth), their text >= 14 px; a new pick steps into the stall within 500 ms, greets in the stall's
// bubble, and Cath's line changes.
test('setup pair cards at 1440x900', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'the desktop stall')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await expect(page.getByRole('heading', { name: 'Quick Game' })).toBeVisible()
  const cards = page.locator('[data-pair-cards] .pair-card[data-producer]')
  await expect(cards).toHaveCount(2)
  await page.waitForTimeout(500)
  const m = await page.evaluate(() => {
    const ul = document.querySelector('[data-pair-cards]')!.getBoundingClientRect()
    const sizes = [...document.querySelectorAll('[data-pair-cards] .pair-card-name, [data-pair-cards] .pair-card-example')].map((e) => parseFloat(getComputedStyle(e).fontSize))
    const boxes = [...document.querySelectorAll('[data-pair-cards] .pair-card')].map((e) => e.getBoundingClientRect().height)
    return { bottom: ul.bottom, sizes, boxes, scroll: document.scrollingElement!.scrollHeight - innerHeight }
  })
  expect(m.bottom, "the left column's content reaches the foot").toBeGreaterThanOrEqual(850)
  expect(Math.min(...m.sizes), 'power text').toBeGreaterThanOrEqual(14)
  expect(Math.min(...m.boxes), 'card height').toBeGreaterThanOrEqual(75)
  expect(m.scroll, 'no page scroll').toBeLessThanOrEqual(0)
  // swap Tomas for Ines: her card and figure arrive, and Cath's line changes
  const says = page.locator('.setup-cath-says .says-pick')
  const before = await says.textContent()
  await page.locator('.producer-card[data-producer="tomas"]').click()
  await expect(cards).toHaveCount(1)
  await page.locator('.producer-card[data-producer="ines"]').click()
  const t0 = Date.now()
  await expect(page.locator('.setup-stall-pair .stall-pair-fig[data-producer="ines"]')).toBeVisible({ timeout: 500 })
  expect(Date.now() - t0).toBeLessThan(500)
  await expect(page.locator('[data-pair-cards] .pair-card[data-producer="ines"]')).toContainText("Ines's Second Opinion")
  await expect(says).not.toHaveText(before!)
  // she greets in the stall's bubble, then Cath has her say again
  await expect(page.locator('.setup-cath-says .says-hello')).toContainText('Ines')
  await expect(page.locator('.setup-cath-says .says-hello')).toHaveCount(0, { timeout: 4000 })
})

test('setup pair cards: hidden on a short desktop and a phone', async ({ page }, testInfo) => {
  if (testInfo.project.name === 'desktop-chromium') await page.setViewportSize({ width: 1280, height: 800 })
  else test.skip(testInfo.project.name !== 'phone', 'desktop or phone')
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await expect(page.getByRole('heading', { name: 'Quick Game' })).toBeVisible()
  await expect(page.locator('[data-pair-cards]')).toBeHidden()
})
