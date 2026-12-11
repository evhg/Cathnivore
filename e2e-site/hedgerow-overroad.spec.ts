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

// Plan item 974 slice 10: at rest, a tall tower straight below the road stands inside its plot (roadScale), so the
// lane cell above it is left as it was: under 3% of its pixels change when the tower goes in.
for (const kind of ['scarecrow', 'silo', 'windmill', 'mast']) {
  test(`at rest a ${kind} below the road leaves the lane cell above it clear`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/hedgerow/?sandbox=1&2d')
    await page.evaluate(() => {
      const seen = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [String(i + 1), true]))
      localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: {}, seenBefore: seen, seen: {}, tips: { all: true } }))
    })
    await page.goto('/hedgerow/?sandbox=1&2d&level=34')
    await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 60_000 })
    await page.waitForTimeout(1200)
    // The plot: below a lane cell, not on the lane, away from Cath (who may walk the road near the depot).
    const spot = await page.evaluate(() => {
      const g = (window as unknown as { hedgerow: HG }).hedgerow.game()!
      const lane = new Set<string>()
      const p = g.level.path
      for (let i = 1; i < p.length; i++) {
        const [ax, ay] = p[i - 1]!
        const [bx, by] = p[i]!
        const n = Math.max(Math.abs(bx! - ax!), Math.abs(by! - ay!))
        for (let t = 0; t <= n; t++) lane.add(`${ax! + Math.sign(bx! - ax!) * t},${ay! + Math.sign(by! - ay!) * t}`)
      }
      const out: Array<[number, number]> = []
      for (let r = 1; r < g.level.rows; r++)
        for (let c = 0; c < g.level.cols; c++) if (lane.has(`${c},${r - 1}`) && !lane.has(`${c},${r}`)) out.push([c, r])
      return out
    })
    expect(spot.length).toBeGreaterThan(0)
    const cellPx = (c: number, r: number) =>
      page.evaluate(([c, r]) => {
        const hg = (window as unknown as { hedgerow: HG & { cellCenter(c: number, r: number): { x: number; y: number } } }).hedgerow
        const cv = document.getElementById('canvas') as HTMLCanvasElement
        const b = cv.getBoundingClientRect()
        const k = cv.width / b.width
        const a = hg.cellCenter(c, r), z = hg.cellCenter(c + 1, r)
        const s = Math.abs(z.x - a.x)
        const x = Math.round((a.x - s / 2 - b.left) * k), y = Math.round((a.y - s / 2 - b.top) * k), n = Math.round(s * k)
        return Array.from(cv.getContext('2d')!.getImageData(x, y, n, n).data)
      }, [c, r] as const)
    let checked = 0
    for (const [c, r] of spot.slice(0, 6)) {
      const before = await cellPx(c, r - 1)
      const placed = await page.evaluate(([kind, c, r]) => {
        const hg = (window as unknown as { hedgerow: HG }).hedgerow
        const g = hg.game()!
        const n = g.towers.length
        hg.place(g, kind, c, r)
        return g.towers.length > n
      }, [kind, c, r] as const)
      if (!placed) continue
      await page.waitForTimeout(700)
      const after = await cellPx(c, r - 1)
      let changed = 0
      for (let i = 0; i < before.length; i += 4)
        if (Math.abs(before[i]! - after[i]!) + Math.abs(before[i + 1]! - after[i + 1]!) + Math.abs(before[i + 2]! - after[i + 2]!) > 90) changed++
      expect(changed / (before.length / 4), `${kind} at ${c},${r}: lane cell ${c},${r - 1}`).toBeLessThan(0.03)
      checked++
      if (checked >= 2) break
    }
    expect(checked).toBeGreaterThan(0)
  })
}
