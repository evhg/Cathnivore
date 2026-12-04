import { test, expect } from '@playwright/test'

// Plan item 837: on a phone each stop's name stands level with its coin (its centre within 10 px of the coin's), not
// hung from the coin's top, where it sat 24 px high, level with the road above, and read as that stop's name.
test('a phone stop name stands level with its coin', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) > 599, 'the phone trail')
  await page.goto('/hedgerow/?2d')
  await page.evaluate(() => {
    const stars = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [String(i + 1), 3]))
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { 21: true, 27: true }, tips: { build: true, hero: true, early: true, pie: true, spec: true } }))
  })
  await page.goto('/hedgerow/')
  await page.locator('button.node.next').waitFor()
  await page.evaluate(() => document.fonts.ready)
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('#screen-select li.act[data-act="4"] .trail .node:disabled')].map((n) => {
      const c = n.querySelector('.level-num')!.getBoundingClientRect()
      const t = n.querySelector('.level-name')!.getBoundingClientRect()
      return { lv: n.dataset.level, dy: Math.round((t.top + t.bottom) / 2 - (c.top + c.bottom) / 2) }
    }),
  )
  expect(rows.length).toBeGreaterThan(3)
  for (const r of rows) expect(Math.abs(r.dy), `level ${r.lv}`).toBeLessThanOrEqual(10)
})
