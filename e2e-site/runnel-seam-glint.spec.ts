import { expect, test } from '@playwright/test'

// Plan item 816: pointing at a tile (or focusing it) lights its joined-but-dry seams, so a connection can be checked
// before the water reaches it; leaving it puts them out.
test('a tile under the pointer lights its joined seams', async ({ page }, info) => {
  test.skip(info.project.name !== 'site-desktop', 'a mouse hover')
  await page.clock.setFixedTime(new Date('2026-11-17T10:00:00Z'))
  await page.goto('/runnel/?nohelp&sky=noon,clear')
  await expect(page.locator('.tiles > g.cell').first()).toBeVisible()
  const pick = await page.evaluate(() => {
    for (const j of document.querySelectorAll<SVGGElement>('#board .joins .join:not(.wet)')) return Number(j.dataset.join!.split('-')[0])
    return -1
  })
  expect(pick, 'a dry joined seam on the board').toBeGreaterThanOrEqual(0)
  await expect(page.locator('#board .join.hot')).toHaveCount(0)
  await page.locator('#board .tiles > g.cell').nth(pick).hover()
  const hot = page.locator('#board .join.hot')
  await expect.poll(() => hot.count()).toBeGreaterThan(0)
  const keys = await hot.evaluateAll((gs) => gs.map((g) => (g as SVGGElement).dataset.join!.split('-')))
  for (const k of keys) expect(k).toContain(String(pick))
  await page.mouse.move(2, 2)
  await expect(hot).toHaveCount(0)
})
