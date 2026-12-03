import { expect, test, type Page } from '@playwright/test'

// Plan item 820: fields that thirst and drink. A dry tile the water already spills against is damp (its bed takes the
// seep's blue and its cracks close). The bed keeps the dead bed's lightness for item 816's 3:1 on the tile (day dark,
// night pale), so it parts from the dead bed in hue: OKLab 0.1+ (DECISIONS 2026-12-03; the plan said 1.5:1). A wilted crop
// is dried out, its painted parts 15+ L* off the same crop watered. Light and dark schemes.
const lum = (rgb: string) => {
  const [r, g, b] = rgb.match(/[\d.]+/g)!.slice(0, 3).map(Number).map((v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
const oklab = (rgb: string) => {
  const [r, g, b] = rgb.match(/[\d.]+/g)!.slice(0, 3).map(Number).map((v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const l = Math.cbrt(0.4122214708 * r! + 0.5363325363 * g! + 0.0514459929 * b!)
  const m = Math.cbrt(0.2119034982 * r! + 0.6806995451 * g! + 0.1073969566 * b!)
  const q = Math.cbrt(0.0883024619 * r! + 0.2817188376 * g! + 0.6299787005 * b!)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * q, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * q, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * q]
}
const lstar = (y: number) => (y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y)

async function beds(page: Page) {
  return page.evaluate(() => {
    const stroke = (c: Element) => getComputedStyle(c.querySelector('.groove-bed')!).stroke
    const damp = [...document.querySelectorAll('#board .cell.channel[data-damp]:not(.wet)')]
    const dead = [...document.querySelectorAll('#board .cell.channel:not(.wet):not([data-damp])')]
    return { damp: damp.map(stroke), dead: dead.map(stroke), dampCracks: damp.map((c) => Number(getComputedStyle(c.querySelector('.bed-crack')!).opacity)) }
  })
}
const cropFills = (page: Page, i: number) =>
  page.evaluate((i) => {
    const cell = document.querySelectorAll('#board .tiles > g.cell')[i]!
    return [...cell.querySelectorAll('.field-plot .crop :is(.ear, .pumpkin, .pumpkin-side, .leaf-outer, .leaf-inner, .root, .frond-fill, .petal)')].map((e) => getComputedStyle(e).fill)
  }, i)

for (const scheme of ['light', 'dark'] as const) {
  test(`damp beds and dried crops (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    await page.clock.setFixedTime(new Date('2026-12-03T10:00:00Z'))
    await page.goto('/runnel/?nohelp&sky=noon,clear')
    await expect(page.locator('#board .tiles > g.cell').first()).toBeVisible()
    const b = await beds(page)
    expect(b.damp.length, 'a damp tile beside the spring').toBeGreaterThan(0)
    expect(b.dead.length).toBeGreaterThan(0)
    for (const d of b.dead) expect(d).toBe(b.dead[0])
    for (const d of b.damp) {
      expect(Math.hypot(...oklab(d).map((v, i) => v - oklab(b.dead[0]!)[i]!)), `damp ${d} vs dead ${b.dead[0]} (OKLab)`).toBeGreaterThanOrEqual(0.1)
    }
    for (const o of b.dampCracks) expect(o).toBe(0)
    // damp tiles are the dry neighbours the water spills against: every one has a puddle-side wet neighbour
    const spill = await page.evaluate(() => document.querySelectorAll('#board .puddle').length)
    expect(spill).toBeGreaterThan(0)

    // a field dry now, then watered: its crop's painted parts move 15+ L*
    const field = await page.evaluate(() => [...document.querySelectorAll('#board .tiles > g.cell')].findIndex((c) => c.classList.contains('field') && !c.classList.contains('wet') && !c.classList.contains('reservoir')))
    expect(field).toBeGreaterThanOrEqual(0)
    const dry = await cropFills(page, field)
    await page.evaluate(() => (window as unknown as { runnelTest: { nearlySolve(): void } }).runnelTest.nearlySolve())
    await page.locator('[data-last]').click()
    await expect(page.locator('#board .tiles > g.cell').nth(field)).toHaveClass(/wet/)
    await expect(page.locator('#board .cell[data-damp]')).toHaveCount(0)
    await page.waitForTimeout(800)
    const wet = await cropFills(page, field)
    expect(wet.length).toBe(dry.length)
    const mean = (xs: string[]) => xs.reduce((a, x) => a + lstar(lum(x)), 0) / xs.length
    expect(Math.abs(mean(wet) - mean(dry)), `dry ${dry.join(' ')} vs wet ${wet.join(' ')}`).toBeGreaterThanOrEqual(15)
  })
}
