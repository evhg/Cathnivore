import { expect, test } from '@playwright/test'

// Plan item 921: Bea drawn to the family's art: on the solved board she stands in her garden, her head 22 px+ at D
// (drawn; 50 before plan item 979 brought her to the valley's scale), and on a phone none of her (head, bunches,
// cardigan) stands on a board tile.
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
  if (page.viewportSize()!.width >= 1100) expect(r.head).toBeGreaterThanOrEqual(22)
})

// Plan item 979: one scale for the cast: in the valley Cath (the walker, full length) stands 1.6x her six-year-old's
// height or more, measured as drawn (their shapes' painted boxes).
test('Cath stands 1.6x Bea or more in the valley', async ({ page }) => {
  await page.goto('/runnel/?shotwin&nohelp')
  await expect(page.locator('.bea-garden .bea-runner')).toBeVisible({ timeout: 15_000 })
  await page.waitForTimeout(5000)
  const h = await page.evaluate(() => {
    const drawn = (el: Element | null) => {
      if (!el) return 0
      let t = 1e9, b = -1e9
      for (const s of el.querySelectorAll('path, circle, ellipse, rect, polygon, line, polyline')) {
        if (s.closest('defs, clipPath, mask')) continue
        const cs = getComputedStyle(s)
        if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') continue
        const r = s.getBoundingClientRect()
        if (r.width * r.height === 0) continue
        t = Math.min(t, r.top)
        b = Math.max(b, r.bottom)
      }
      return t < 1e9 ? b - t : 0
    }
    const walker = document.querySelector('#valley-walker')
    return { cath: walker && !walker.closest('[hidden]') ? drawn(walker) : 0, bea: drawn(document.querySelector('.bea-runner')) }
  })
  test.skip(!h.cath, 'no valley walker at this size')
  expect(h.bea).toBeGreaterThan(0)
  expect(h.cath / h.bea).toBeGreaterThanOrEqual(1.6)
})
