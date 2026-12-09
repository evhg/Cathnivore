import { expect, test } from '@playwright/test'

// Plan item 921: Bea drawn to the family's art: on the solved board she stands in her garden, her head 50 px+ at D
// (drawn), and on a phone none of her (head, bunches, cardigan) stands on a board tile.
test('Bea stands in her garden, off the board, her face drawn', async ({ page }) => {
  await page.goto('/runnel/?shotwin&nohelp')
  const bea = page.locator('.bea-garden .bea-runner')
  await expect(bea).toBeVisible({ timeout: 15_000 })
  await page.waitForTimeout(5000)
  await expect(bea.locator('.ga-eye-hi')).toHaveCount(2)
  await expect(bea.locator('svg.is-cheer')).toHaveCount(1)
  const r = await bea.evaluate((e) => {
    const head = e.querySelector('circle.ga-skin')!.getBoundingClientRect()
    let onTile = 0
    for (const part of e.querySelectorAll('.ga-skin, .ga-hair, .ga-cardi')) {
      const q = part.getBoundingClientRect()
      const x = (q.left + q.right) / 2, y = (q.top + q.bottom) / 2
      if (document.elementsFromPoint(x, y).some((el) => el.matches?.('#board .tiles > g.cell .tile'))) onTile++
    }
    return { head: head.height, onTile }
  })
  expect(r.onTile, 'her parts on a tile').toBe(0)
  if (page.viewportSize()!.width >= 1100) expect(r.head).toBeGreaterThanOrEqual(50)
})
