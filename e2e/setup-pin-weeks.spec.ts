import { expect, test } from '@playwright/test'

// Plan item 882: at 1440x900 step 3's column (Hollowell's memo, Cath's pins) had a 188 px empty band under the tin;
// the tin now lists the market's three weeks (what each makes cheaper, this week's marked), so the band is under 60 px
// and the column's content stays inside it.
test('step 3 lists the market weeks under the pins, with no tall empty band', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-chromium', 'the desktop Setup')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.getByText('Quick Game').click()
  const weeks = page.locator('.pin-weeks')
  await expect(weeks).toBeVisible()
  await expect(weeks.locator('p[data-week]')).toHaveCount(1)
  await expect(weeks.locator('p')).toHaveCount(4)
  const m = await page.evaluate(() => {
    const col = document.querySelector('.pin-tin')!.closest('.setup-step')!.getBoundingClientRect()
    const tin = document.querySelector('.pin-tin')!.getBoundingClientRect()
    return { band: col.bottom - tin.bottom, over: tin.bottom - col.bottom }
  })
  expect(m.band, 'empty band under the tin').toBeLessThan(60)
  expect(m.over, 'the tin inside its column').toBeLessThanOrEqual(0)
})
