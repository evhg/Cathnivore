import { expect, test } from '@playwright/test'

// Plan item 766 (critique plan1129a, l27 P 3D): Cath vanished behind a Radio Mast on her camera side. A tower standing
// between the camera and her now fades to a ghost while it does, and turns solid again once she's clear.
type H = {
  game: () => { hero: { x: number; y: number; tx: number; ty: number }; towers: Array<{ col: number; row: number }> } | null
  cam3d: () => { x: number; z: number } | null
  place: (g: unknown, kind: string, c: number, r: number) => unknown
  towerFades3d: () => Array<{ id: number; fade: number }>
}
type W = { hedgerow?: H; __hold?: [number, number] }

test('a Radio Mast between the camera and Cath fades, then comes back', async ({ page }) => {
  test.setTimeout(240_000)
  await page.goto('/hedgerow/?sandbox=1')
  const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, move: true }
  await page.evaluate((t) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, seenBefore: { 27: true }, tips: t })), tips)
  await page.goto('/hedgerow/?sandbox=1&level=27')
  await page.waitForFunction(() => !!(window as unknown as W).hedgerow?.game() && !!(window as unknown as W).hedgerow!.cam3d(), null, { timeout: 120_000 })
  const placed = await page.evaluate(() => {
    const w = window as unknown as W
    const h = w.hedgerow!
    const g = h.game()!
    h.place(g, 'mast', 5, 6)
    if (!g.towers.some((t) => t.col === 5 && t.row === 6)) return false
    const cam = h.cam3d()!
    // hold her just behind the mast, on the far side from the lens
    const dx = 5.5 - cam.x, dz = 6.5 - cam.z, n = Math.hypot(dx, dz)
    w.__hold = [5.5 + (dx / n) * 0.75, 6.5 + (dz / n) * 0.75]
    setInterval(() => {
      const p = w.__hold!
      g.hero.x = g.hero.tx = p[0]
      g.hero.y = g.hero.ty = p[1]
    }, 50)
    return true
  })
  expect(placed).toBe(true)
  const fade = () => page.evaluate(() => Math.max(0, ...(window as unknown as W).hedgerow!.towerFades3d().map((t) => t.fade)))
  await expect.poll(fade, { timeout: 120_000 }).toBeGreaterThan(0.5)
  // she steps out in front of it: solid again
  await page.evaluate(() => {
    const w = window as unknown as W
    const cam = w.hedgerow!.cam3d()!
    const dx = 5.5 - cam.x, dz = 6.5 - cam.z, n = Math.hypot(dx, dz)
    w.__hold = [5.5 - (dx / n) * 1.6, 6.5 - (dz / n) * 1.6]
  })
  await expect.poll(fade, { timeout: 120_000 }).toBe(0)
})
