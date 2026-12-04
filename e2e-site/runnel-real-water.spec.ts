import { expect, test, type Page } from '@playwright/test'

// Plan item 829: real water in the channels. A wet channel is water in its trench: lit edges, a deeper middle, thin
// streaks drifting downstream (held still under reduced motion), and no coupling at the seams (the wet seam carries the
// channel's own water; its lit stitches are gone). Solved, each channel's water stands 3:1+ on the ground of the field it
// waters (the field's crop, tufts and flowers hidden for the reading), light and dark schemes, at D.

async function open(page: Page, scheme: 'light' | 'dark', reducedMotion: 'reduce' | 'no-preference') {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion })
  await page.clock.setFixedTime(new Date('2026-12-04T10:00:00Z'))
  await page.goto('/runnel/?nohelp&sky=noon,clear')
  await expect(page.locator('#board .tiles > g.cell').first()).toBeVisible()
}

test('a wet channel carries flowing water and no couplings; reduced motion holds it still', async ({ page }) => {
  await open(page, 'light', 'no-preference')
  await page.evaluate(() => (window as unknown as { runnelTest: { nearlySolve(): void } }).runnelTest.nearlySolve())
  await page.waitForTimeout(900)
  const r = await page.evaluate(() => {
    const wet = [...document.querySelectorAll('#board .cell.wet:not(.reservoir)')]
    const streaks = wet.flatMap((c) => [...c.querySelectorAll('.shimmer')])
    const deep = wet.flatMap((c) => [...c.querySelectorAll('.water-deep')])
    const joins = [...document.querySelectorAll('#board .join.wet')]
    const visible = (e: Element) => getComputedStyle(e).display !== 'none' && Number(getComputedStyle(e).opacity) > 0.05
    return {
      wet: wet.length,
      streaks: streaks.length,
      streakCaps: [...new Set(streaks.map((s) => getComputedStyle(s).strokeLinecap))],
      streakAnim: [...new Set(streaks.map((s) => getComputedStyle(s).animationName))],
      deep: deep.length,
      deepDiffers: deep.every((d) => getComputedStyle(d).stroke !== getComputedStyle(d.parentElement!.querySelector('.water:not(.water-deep)')!).stroke),
      joins: joins.length,
      ticks: joins.flatMap((j) => [...j.querySelectorAll('.join-tick')]).filter(visible).length,
      joinWater: joins.filter((j) => visible(j.querySelector('.join-water')!)).length,
    }
  })
  expect(r.wet).toBeGreaterThan(5)
  expect(r.streaks).toBeGreaterThanOrEqual(r.wet)
  expect(r.streakCaps, 'streaks, not round bolts').toEqual(['butt'])
  expect(r.streakAnim).toEqual(['flow'])
  expect(r.deep).toBeGreaterThan(0)
  expect(r.deepDiffers, 'a deeper middle than the lit edge').toBe(true)
  expect(r.joins).toBeGreaterThan(0)
  expect(r.ticks, 'no stitches across a wet seam').toBe(0)
  expect(r.joinWater, 'every wet seam carries the water across').toBe(r.joins)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  const held = await page.evaluate(() => [...new Set([...document.querySelectorAll('#board .cell.wet .shimmer')].map((s) => getComputedStyle(s).animationName))])
  expect(held).toEqual(['none'])
})

for (const scheme of ['light', 'dark'] as const) {
  test(`solved, the water stands 3:1 on the fields it waters (${scheme})`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, scheme, 'reduce')
    await page.evaluate(() => (window as unknown as { runnelTest: { nearlySolve(): void } }).runnelTest.nearlySolve())
    await page.locator('[data-last]').click()
    await expect(page.locator('#board.won, #board .won, .board.won').first()).toBeAttached()
    await page.waitForTimeout(1500)
    await page.addStyleTag({ content: '.cell.field.wet > :not(.tile, .tile-side, .piece-clip) { visibility: hidden !important } .win-strip { display: none !important }' })
    await page.waitForTimeout(200)
    const png = (await page.screenshot()).toString('base64')
    const ratios = await page.evaluate(async (b64) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b64
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const g = c.getContext('2d')!
      g.drawImage(img, 0, 0)
      const k = img.width / innerWidth
      const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      const Y = (x: number, y: number) => {
        const d = g.getImageData(Math.round(x * k) - 2, Math.round(y * k) - 2, 5, 5).data
        let s = 0
        for (let i = 0; i < d.length; i += 4) s += 0.2126 * lin(d[i]!) + 0.7152 * lin(d[i + 1]!) + 0.0722 * lin(d[i + 2]!)
        return s / (d.length / 4)
      }
      const out: number[] = []
      for (const cell of document.querySelectorAll('#board .cell.field.wet:not(.reservoir)')) {
        const w = cell.querySelector<SVGLineElement>('.water:not(.water-deep)')
        if (!w) continue
        const m = w.getScreenCTM()!
        const pt = (x: number, y: number) => new DOMPoint(x, y).matrixTransform(m)
        const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map((a) => Number(w.getAttribute(a)))
        const L = Math.hypot(x2! - x1!, y2! - y1!)
        const [ux, uy] = [(x2! - x1!) / L, (y2! - y1!) / L]
        const [nx, ny] = [-uy, ux]
        const [wx, wy] = [(x1! + x2!) / 2, (y1! + y2!) / 2]
        const S = Math.hypot(x1!, y1!) / 0.58
        const yw = [0, 3.5, -3.5].reduce((a, o) => { const q = pt(wx + nx * o, wy + ny * o); return a + Y(q.x, q.y) / 3 }, 0)
        const fs = [60, 85, 110, 140, 220, 250, 275, 300].map((deg) => {
          const r = (deg * Math.PI) / 180
          const q = pt((ux * Math.cos(r) - uy * Math.sin(r)) * S * 0.72, (uy * Math.cos(r) + ux * Math.sin(r)) * S * 0.72)
          return Y(q.x, q.y)
        }).sort((a, b) => a - b)
        const yf = (fs[3]! + fs[4]!) / 2
        out.push((Math.max(yw, yf) + 0.05) / (Math.min(yw, yf) + 0.05))
      }
      return out
    }, png)
    expect(ratios.length).toBeGreaterThan(3)
    for (const r of ratios) expect(r, ratios.map((x) => x.toFixed(2)).join(' ')).toBeGreaterThanOrEqual(3)
  })
}
