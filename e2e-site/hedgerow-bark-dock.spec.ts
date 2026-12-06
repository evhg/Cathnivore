import { expect, test, type Page } from '@playwright/test'

// Plan item 866: where no spot on the field clears every placed tower, Cath's live line docks off the field (on a
// phone on the field's foot over the 'Next: Round' grip, never on the tray's cards (plan1205e), at D under Coming up). In a sandbox l27 and l34 at
// round 18 (2D and 3D, P and D) her line, whenever it shows, meets no placed tower, a docked line meets the canvas
// nowhere, and its words are 14 px or more. (plan1205d hedge-l34-2d-P: 'Look at them go!' over the top plots.)
const stars = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [String(i + 1), 3]))
const tips = Object.fromEntries('ambush boss-move bridge build down early hero knock neighbours neighbours-intro pie pie-ready pop post-uncovered rally rally-intro send showdown spec upgrade x5'.split(' ').map((k) => [k, true]))
type B = { x: number; y: number; w: number; h: number }
type Said = { box: B; docked: boolean; towers: B[]; canvas: B; fs: number; grip: string | null; tray: number }
const meet = (a: B, b: B) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

async function field(page: Page, level: number, d3: boolean): Promise<void> {
  const q = d3 ? '' : '&2d'
  await page.goto(`/hedgerow/?sandbox=1${q}`)
  await page.evaluate(([s, t, l]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [l]: true }, seen: {}, tips: t })), [stars, tips, level] as const)
  await page.goto(`/hedgerow/?sandbox=1${q}&level=${level}`)
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: { game: () => unknown } }).hedgerow?.game(), null, { timeout: 90_000 })
  await page.addStyleTag({ content: '#intro { display: none !important; }' })
  // (876: an unsettled 3D camera moved the towers after her line was placed, about 1 run in 3 on a phone)
  if (d3) await expect.poll(() => page.evaluate(() => (window as unknown as { hedgerow: { camSettled: () => boolean } }).hedgerow.camSettled()), { timeout: 60_000 }).toBe(true)
  await page.evaluate(() => {
    type G = { level: { path: number[][]; path2?: number[][]; rows: number; cols: number; towers: string[]; waves: unknown[] }; wave: number }
    const h = (window as unknown as { hedgerow: { game: () => G; place: (g: G, t: string, c: number, r: number) => { ok: boolean }; sendWave: (g: G, f: boolean) => void } }).hedgerow
    const g = h.game()
    const path = [...g.level.path, ...(g.level.path2 ?? [])]
    const near = (c: number, r: number) => Math.min(...path.map(([pc, pr]) => Math.abs(pc! - c) + Math.abs(pr! - r)))
    const spots: number[][] = []
    for (let r = 0; r < g.level.rows; r++) for (let c = 0; c < g.level.cols; c++) spots.push([near(c, r), c, r])
    spots.sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!)
    let n = 0
    for (const [, c, r] of spots) {
      if (n >= 12) break
      if (h.place(g, g.level.towers[n % g.level.towers.length]!, c!, r!).ok) n++
    }
    g.wave = Math.min(17, g.level.waves.length - 2)
    h.sendWave(g, true)
  })
}

const settled = (page: Page) => page.evaluate(() => (window as unknown as { hedgerow: { camSettled: () => boolean } }).hedgerow.camSettled())

async function speak(page: Page, dock: boolean): Promise<Said | null> {
  // (E2E 28c6bc08, D l34 3D: a boss in the round pushes the 3D camera in, sliding the towers under a line placed a
  // moment before; she re-places it within 250 ms. Speak on a settled camera, and drop a sample it moved during.)
  await expect.poll(() => settled(page), { timeout: 30_000 }).toBe(true)
  const shown = await page.evaluate((d) => {
    document.getElementById('bubble')!.hidden = true
    return (window as unknown as { hedgerow: { testBark: (k: string, d: boolean) => boolean } }).hedgerow.testBark('combo', d)
  }, dock)
  if (!shown) return null
  await page.waitForTimeout(400)
  // (876: its entrance (scale .92 and a 10 px drop) runs on frames: under headless 3D it was still running at 400 ms,
  // the eased box 4 px onto a tower its planned box cleared)
  await page.evaluate(() => Promise.all(document.getElementById('cath-bark')!.getAnimations().map((a) => a.finished.catch(() => undefined))))
  if (!(await settled(page))) return null
  return page.evaluate(() => {
    if (!(window as unknown as { hedgerow: { camSettled: () => boolean } }).hedgerow.camSettled()) return null
    const el = document.getElementById('cath-bark')!
    const bk = (window as unknown as { hedgerow: { bark: () => { towers: B[]; docked: boolean } | null } }).hedgerow.bark()
    if (!bk || el.hidden) return null
    const r = el.getBoundingClientRect()
    const c = document.getElementById('canvas')!.getBoundingClientRect()
    const grip = document.querySelector('.drawer-handle')
    return {
      box: { x: r.left, y: r.top, w: r.width, h: r.height },
      docked: bk.docked,
      towers: bk.towers,
      canvas: { x: c.left, y: c.top, w: c.width, h: c.height },
      fs: parseFloat(getComputedStyle(el.querySelector('p')!).fontSize),
      grip: grip ? getComputedStyle(grip).visibility : null,
      tray: document.getElementById('panel')?.getBoundingClientRect().top ?? 1e9,
    }
  })
}

function check(s: Said): void {
  expect(s.towers.filter((t) => meet(s.box, t) > 0), `line on a tower ${JSON.stringify(s.box)}`).toEqual([])
  // At D a docked line is off the field; on a phone it stands on the field's foot, wholly above the tray (its cards
  // are what you tap: plan1205e hedge-l34-2d-P had it over Scarecrow and Windmill).
  if (s.docked && s.canvas.w < 600) expect(s.box.y + s.box.h, `docked line on the tray ${JSON.stringify(s.box)}`).toBeLessThanOrEqual(s.tray + 0.5)
  else if (s.docked) expect(meet(s.box, s.canvas), `docked line on the field ${JSON.stringify(s.box)}`).toBe(0)
  expect(s.fs).toBeGreaterThanOrEqual(14)
}

for (const d3 of [false, true])
  for (const level of [27, 34]) {
    test(`${d3 ? '3D' : '2D'} level ${level}, round 18: Cath's line meets no tower, docked off the field if it must`, async ({ page }) => {
      test.setTimeout(150_000)
      await field(page, level, d3)
      let spoke = 0
      for (let i = 0; i < 3; i++) {
        await page.waitForTimeout(d3 ? 2500 : 1200)
        const s = await speak(page, false)
        if (!s) continue
        spoke++
        check(s)
      }
      // (plan1205e: on a phone a field with no clear spot, its foot included, keeps her quiet rather than cover a tower
      // or the tray's cards; l27 at round 18 can be that full)
      if (page.viewportSize()!.width >= 600) expect(spoke).toBeGreaterThan(0)
    })
  }

test('a docked line sits over the grip on a phone (or on the field when a tower is there), under Coming up at D', async ({ page }) => {
  test.setTimeout(120_000)
  await field(page, 34, false)
  await page.waitForTimeout(1200)
  const s = await speak(page, true)
  const phone = page.viewportSize()!.width < 600
  // (E2E 6e460e0e: on a phone at l34 the field's foot holds the depot, its board and the round's rosette, with 130 px
  // left for her line: she keeps quiet there rather than cover a counter)
  if (phone && !s) return
  expect(s).not.toBeNull()
  if (!phone) expect(s!.docked).toBe(true)
  check(s!)
  if (phone) expect(s!.grip).toBe('visible')
  else {
    const bar = await page.evaluate(() => { const r = document.querySelector('.field-tabbar')?.getBoundingClientRect(); return r ? r.bottom : null })
    if (bar !== null) expect(s!.box.y).toBeGreaterThanOrEqual(bar)
  }
})
