import { expect, test } from '@playwright/test'

// Plan item 775: at a desktop a dotted route joins the chosen chapter's stop on the atlas to its medallion in the
// rail, crossing Cath's column at her feet; she stands there at 328 px+ (the
// most the gap between the atlas and the rail holds: the item asked 340, which shrank the atlas and left chapter 2's
// ticket no place by its stop).
for (const [width, height] of [[1440, 900], [1280, 800], [1920, 1080]] as const) {
  test(`the route links the stop and its chapter, Cath on it, at ${width}x${height}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'desktop only')
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.getByRole('button', { name: 'Campaign' }).click()
    const link = page.locator('[data-route-link] path')
    await expect(link).toHaveCount(1)
    await page.waitForTimeout(700)
    const check = async (id: string) => {
      await expect(page.locator('[data-route-link]')).toHaveAttribute('data-route-link', id)
      await page.waitForTimeout(300)
      return page.evaluate((id) => {
        const path = document.querySelector<SVGPathElement>('[data-route-link] path')!
        const ctm = path.getScreenCTM()!
        const at = (l: number) => new DOMPoint(path.getPointAtLength(l).x, path.getPointAtLength(l).y).matrixTransform(ctm)
        const p0 = at(0)
        const p1 = at(path.getTotalLength())
        const gap = (p: DOMPoint, e: Element) => {
          const r = e.getBoundingClientRect()
          return Math.hypot(Math.max(r.left - p.x, 0, p.x - r.right), Math.max(r.top - p.y, 0, p.y - r.bottom))
        }
        const stop = document.querySelector(`.cmp-map-svg .cmp-pin[data-chapter="${id}"] .cmp-pin-disc`)!
        const medal = document.querySelector(`li.cmp-stop[data-chapter="${id}"] .cmp-medallion`)!
        const fig = document.querySelector('.cmp-map-host .cmp-header-cath')!.getBoundingClientRect()
        return { a: gap(p0, stop), b: gap(p1, medal), cath: fig.height }
      }, id)
    }
    const first = await check('fresh-meat')
    expect(first.a).toBeLessThanOrEqual(12)
    expect(first.b).toBeLessThanOrEqual(12)
    expect(first.cath).toBeGreaterThanOrEqual(328)
    // Plan item 830: on a wider, taller window the spread widens to 1520 and she grows with it (340 px there before)
    if (width >= 1920) expect(first.cath).toBeGreaterThanOrEqual(420)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    // pointing at another chapter in the rail moves the route to it
    await page.locator('li.cmp-stop[data-chapter="the-plan"]').hover()
    const other = await check('the-plan')
    expect(other.a).toBeLessThanOrEqual(12)
    expect(other.b).toBeLessThanOrEqual(12)
    // her chapter's standard follows the route; its banner tops her column and ends above her bubble
    await expect(page.locator('[data-standard]')).toHaveAttribute('data-standard', 'the-plan')
    // Plan item 830: and its pennant is planted at the route's stop on the map, above the disc
    await expect(page.locator('.cmp-map-svg [data-pennant]')).toHaveAttribute('data-pennant', 'the-plan')
    const flag = await page.evaluate(() => {
      const f = document.querySelector('.cmp-map-pennant')!.getBoundingClientRect()
      const d = document.querySelector('.cmp-pin[data-chapter="the-plan"] .cmp-pin-disc')!.getBoundingClientRect()
      return { dx: Math.abs(f.left - d.left), w: d.width, bottom: f.bottom, mid: d.top + d.height / 2 }
    })
    expect(flag.dx).toBeLessThanOrEqual(flag.w)
    expect(flag.bottom).toBeLessThanOrEqual(flag.mid)
    const box = await page.evaluate(() => {
      const r = (s: string) => document.querySelector(s)!.getBoundingClientRect()
      return { banner: r('.cmp-standard-banner'), line: r('.cmp-map-host .cmp-cath-line'), map: r('.cmp-map'), pole: r('.cmp-standard-pole') }
    })
    expect(box.banner.top - box.map.top).toBeLessThanOrEqual(40)
    expect(box.banner.bottom).toBeLessThanOrEqual(box.line.top)
    expect(box.banner.height).toBeGreaterThanOrEqual(150)
    expect(box.pole.bottom).toBeGreaterThan(box.line.bottom + 150)
  })
}
