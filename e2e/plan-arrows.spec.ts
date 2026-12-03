import { test, expect, type Page } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 814: at a desktop table, hovering (or focusing) one of Hollowell's moves draws a line from its row on
// the plan to each region it targets, its end inside that region's hex; leaving the row clears it.

async function start(page: Page, seed: string) {
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await fillSeed(page, seed)
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game').waitFor()
  await page.locator('.plan-strip').waitFor()
}

for (const [w, h] of [
  [1440, 900],
  [1280, 800],
] as const) {
  test(`a plan move's targets are drawn from its row at ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h })
    await start(page, '7')
    let drawn = 0
    for (const i of [0, 1, 2]) {
      const row = page.locator('.plan-strip-item > button:first-child').nth(i)
      await row.hover()
      await page.waitForTimeout(150)
      const r = await page.evaluate(() => {
        const out: Array<{ id: string; inside: boolean }> = []
        for (const g of document.querySelectorAll<SVGGElement>('.plan-arrows .plan-arrow')) {
          const id = g.dataset.target!
          const hex = document.querySelector(`.map-wrap g[data-region="${id}"] > polygon.land-layer`)!.getBoundingClientRect()
          const x = Number(g.dataset.endX)
          const y = Number(g.dataset.endY)
          out.push({ id, inside: x > hex.left && x < hex.right && y > hex.top && y < hex.bottom })
        }
        const lit = [...document.querySelectorAll<SVGGElement>('.map-wrap g[data-region][data-threat]')].map((g) => g.dataset.region!)
        return { out, lit }
      })
      // One line per region the move lights, each ending inside its hex.
      expect(r.out.map((o) => o.id).sort()).toEqual(r.lit.sort())
      for (const o of r.out) expect(o.inside, o.id).toBe(true)
      drawn += r.out.length
      await page.mouse.move(2, 2)
      await expect(page.locator('.plan-arrows')).toHaveCount(0)
    }
    expect(drawn).toBeGreaterThan(0)
  })
}
