import { expect, test } from '@playwright/test'

// Plan item 974: a tower whose sprite reaches over the road (a scarecrow's hat over the lane above its plot) stands whole
// while that road is empty, and fades its overhang to a ghost while a vehicle is there, so it never hides the lorries.
type G = { level: { path: number[][]; cols: number; rows: number }; towers: Array<{ id: number; col: number; row: number }>; enemies: unknown[] }
type HG = {
  game(): G | null
  place(g: G, kind: string, c: number, r: number): unknown
  spawn(kind: string, dist: number): void
  renderer(): { overRoad: Map<number, number> } | null
}

test('a tower overhanging the road ghosts only while a vehicle passes under it', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/hedgerow/?sandbox=1&2d')
  await page.evaluate(() => {
    const seen = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [String(i + 1), true]))
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: {}, seenBefore: seen, seen: {}, tips: { all: true } }))
  })
  await page.goto('/hedgerow/?sandbox=1&2d&level=34')
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 60_000 })
  // A scarecrow on a plot straight below a lane cell (its hat rises into that cell).
  const id = await page.evaluate(() => {
    const hg = (window as unknown as { hedgerow: HG }).hedgerow
    const g = hg.game()!
    const lane = new Set<string>()
    const p = g.level.path
    for (let i = 1; i < p.length; i++) {
      const [ax, ay] = p[i - 1]!
      const [bx, by] = p[i]!
      const n = Math.max(Math.abs(bx! - ax!), Math.abs(by! - ay!))
      for (let t = 0; t <= n; t++) lane.add(`${ax! + Math.sign(bx! - ax!) * t},${ay! + Math.sign(by! - ay!) * t}`)
    }
    for (let r = 1; r < g.level.rows; r++)
      for (let c = 0; c < g.level.cols; c++) {
        if (!lane.has(`${c},${r - 1}`) || lane.has(`${c},${r}`)) continue
        const before = g.towers.length
        hg.place(g, 'scarecrow', c, r)
        if (g.towers.length > before) return g.towers[g.towers.length - 1]!.id
      }
    return null
  })
  expect(id).not.toBeNull()
  await page.waitForTimeout(800)
  const alpha = () => page.evaluate((tid) => (window as unknown as { hedgerow: HG }).hedgerow.renderer()!.overRoad.get(tid!) ?? null, id)
  expect(await alpha(), 'empty road: the tower whole').toBeGreaterThan(0.99)
  // Vehicles all along the lane: one stands under the hat.
  await page.evaluate(() => {
    const hg = (window as unknown as { hedgerow: HG }).hedgerow
    const p = hg.game()!.level.path
    let len = 0
    for (let i = 1; i < p.length; i++) len += Math.abs(p[i]![0]! - p[i - 1]![0]!) + Math.abs(p[i]![1]! - p[i - 1]![1]!)
    for (let d = 0.5; d < len - 1; d += 0.5) hg.spawn('van', d)
  })
  await expect.poll(alpha, { timeout: 10_000 }).toBeLessThan(0.3)
})
