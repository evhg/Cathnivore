import { expect, test } from '@playwright/test'

// Plan item 775: at a desktop a dotted route joins Cath (at her feet) to the chosen chapter's medallion in the rail.
// Plan item 875: she stands full height at the atlas's edge and presents the chapter with her pointer, its tip on the
// chapter's first home region; the route never enters the atlas, and the chapter's banner over her column is gone (its
// pennant stays planted at the stop).
for (const [width, height] of [[1440, 900], [1280, 800], [1920, 1080]] as const) {
  test(`Cath points at the chapter and the route links her to its card at ${width}x${height}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'desktop only')
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.getByRole('button', { name: 'Campaign' }).click()
    await page.mouse.move(2, 2)
    await expect(page.locator('[data-route-link] path')).toHaveCount(1)
    await expect(page.locator('[data-standard]')).toHaveCount(0)
    await page.waitForTimeout(700)
    for (const id of ['fresh-meat', 'the-plan', 'kingsmarket']) {
      if (id !== 'fresh-meat') await page.locator(`li.cmp-stop[data-chapter="${id}"]`).hover()
      await expect(page.locator('[data-route-link]')).toHaveAttribute('data-route-link', id)
      await expect(page.locator('.cmp-presenter')).toHaveAttribute('data-chapter', id)
      await page.waitForTimeout(500)
      const r = await page.evaluate((id) => {
        const gap = (p: { x: number; y: number }, r: DOMRect) =>
          Math.hypot(Math.max(r.left - p.x, 0, p.x - r.right), Math.max(r.top - p.y, 0, p.y - r.bottom))
        const path = document.querySelector<SVGPathElement>('[data-route-link] path')!
        const ctm = path.getScreenCTM()!
        const len = path.getTotalLength()
        const at = (l: number) => new DOMPoint(path.getPointAtLength(l).x, path.getPointAtLength(l).y).matrixTransform(ctm)
        const atlas = document.querySelector('.cmp-map-svg')!.getBoundingClientRect()
        let inside = 0
        for (let l = 0; l <= len; l += 4) {
          const p = at(l)
          if (p.x > atlas.left && p.x < atlas.right && p.y > atlas.top && p.y < atlas.bottom) inside++
        }
        const presenter = document.querySelector<HTMLElement>('.cmp-presenter')!
        const fig = presenter.getBoundingClientRect()
        const t = presenter.querySelector('[data-cath-tip]')!.getBoundingClientRect()
        const h = presenter.querySelector('[data-cath-hand]')!.getBoundingClientRect()
        const face = document.querySelector(`.cmp-map-svg [data-region="${presenter.dataset.home}"] .cmp-map-ground`)!.getBoundingClientRect()
        const medal = document.querySelector(`li.cmp-stop[data-chapter="${id}"] .cmp-medallion`)!.getBoundingClientRect()
        return {
          inside,
          end: gap(at(len), medal),
          start: gap(at(0), fig),
          cath: fig.height,
          tip: gap({ x: t.left + t.width / 2, y: t.top + t.height / 2 }, face),
          // her fist on the pointer stays on her side of the atlas's edge (she stands beside the map, not on it)
          hand: h.left + h.width / 2 - atlas.right,
          home: presenter.dataset.home,
        }
      }, id)
      expect(r.inside, `${id}: the route stays off the atlas`).toBe(0)
      expect(r.end).toBeLessThanOrEqual(12)
      expect(r.start).toBeLessThanOrEqual(12)
      expect(r.tip, `${id}: the pointer's tip on ${r.home}`).toBe(0)
      expect(r.hand).toBeGreaterThan(-40)
      if (width === 1440) expect(r.cath).toBeGreaterThanOrEqual(520)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    // Plan item 830: the chapter's pennant is planted at its stop on the map
    await expect(page.locator('.cmp-map-svg [data-pennant]')).toHaveAttribute('data-pennant', 'kingsmarket')
  })
}
