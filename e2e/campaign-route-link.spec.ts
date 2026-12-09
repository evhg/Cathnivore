import { expect, test } from '@playwright/test'

// Plan item 775: at a desktop a dotted route joins Cath (at her feet) to the chosen chapter's medallion in the rail.
// Plan item 875: she stands full height at the atlas's edge and presents the chapter with her pointer, its tip on the
// chapter's first home region; the route never enters the atlas, and the chapter's banner over her column is gone (its
// pennant stays planted at the stop). Plan item 882: where the straight pole would cross another region's name or
// landmark, it stops at the atlas's edge instead.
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
          reach: presenter.dataset.reach,
          tipIn: atlas.right - (t.left + t.width / 2),
          // Plan item 882: the pole (fist to tip) meets no other region's name or landmark
          hits: (() => {
            const a = { x: h.left + h.width / 2, y: h.top + h.height / 2 }, b = { x: t.left + t.width / 2, y: t.top + t.height / 2 }
            const boxes = [...document.querySelectorAll('.cmp-map-svg :is(.cmp-map-name, .cmp-landmark)')].map((e) => e.getBoundingClientRect())
              .filter((r) => r.width > 0 && !(r.left + r.width / 2 > face.left && r.left + r.width / 2 < face.right && r.top + r.height / 2 > face.top && r.top + r.height / 2 < face.bottom))
            let n = 0
            for (let i = 0; i <= 100; i++) {
              const x = a.x + ((b.x - a.x) * i) / 100, y = a.y + ((b.y - a.y) * i) / 100
              if (boxes.some((r) => x > r.left && x < r.right && y > r.top && y < r.bottom)) n++
            }
            return n
          })(),
        }
      }, id)
      expect(r.inside, `${id}: the route stays off the atlas`).toBe(0)
      expect(r.end).toBeLessThanOrEqual(12)
      expect(r.start).toBeLessThanOrEqual(12)
      expect(r.hits, `${id}: the pointer meets no other region's name or landmark`).toBe(0)
      // a region she can reach clear she touches; a far one she points toward from the atlas's edge (it's ringed)
      if (r.reach === 'home') expect(r.tip, `${id}: the pointer's tip on ${r.home}`).toBe(0)
      // (plan item 928: it rests in the painted sea about 56 px inside the atlas's box, which runs past the sea: at 24 px
      // the tip lay on the paper beside the map)
      else {
        expect(r.tipIn, `${id}: the pointer rests at the atlas's edge`).toBeLessThanOrEqual(72)
        expect(r.tipIn, `${id}: on the map's sea, not the paper beside it`).toBeGreaterThanOrEqual(40)
      }
      expect(r.hand).toBeGreaterThan(-40)
      if (width === 1440) expect(r.cath).toBeGreaterThanOrEqual(520)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    // Plan item 830: the chapter's pennant is planted at its stop on the map
    await expect(page.locator('.cmp-map-svg [data-pennant]')).toHaveAttribute('data-pennant', 'kingsmarket')
  })
}
