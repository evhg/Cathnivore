import { expect, test } from '@playwright/test'

// Plan item 815: the Hollowell fleet built as vehicles. Each instanced class is its own model (a distinct drawn box
// and vertex count), none wider than the 0.6-cell road, every road vehicle has wheel vertices, and the wheels roll:
// a moving vehicle's driven distance (which turns them in the shader) grows frame on frame. No shader errors.
type Cls = { kind: string; len: number; wide: number; high: number; verts: number; wheelVerts: number; drawn: number; roll: number }
type HG = {
  game(): { enemies: unknown[] }
  spawn(kind: string, dist: number): void
  sendWave(g: unknown, now: boolean): void
  camSettled(): boolean
  renderer(): { rungClasses(): Cls[] }
}
const ROAD = 0.6
const FLYING = new Set(['drone', 'quad'])

for (const size of [{ name: 'D', width: 1440, height: 900 }, { name: 'P', width: 390, height: 844 }])
  test(`level 27 ${size.name}: each Fleet class its own model, within the road, wheels rolling`, async ({ page }) => {
    test.setTimeout(180_000)
    const errors: string[] = []
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.setViewportSize({ width: size.width, height: size.height })
    const stars = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [String(i + 1), 3]))
    const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
    await page.goto('/hedgerow/?sandbox=1')
    await page.evaluate(([s, t]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { 27: true }, seen: {}, tips: t })), [stars, tips] as const)
    await page.goto('/hedgerow/?sandbox=1&level=27')
    await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 90_000 })
    await expect.poll(() => page.evaluate(() => (window as unknown as { hedgerow: HG }).hedgerow.camSettled()), { timeout: 90_000 }).toBe(true)
    // A lorry first (instance 0 of its class), then the round starts so it drives.
    await page.evaluate(() => {
      const h = (window as unknown as { hedgerow: HG }).hedgerow
      h.spawn('lorry', 1.5)
      h.sendWave(h.game(), true)
    })
    const cls = () => page.evaluate(() => (window as unknown as { hedgerow: HG }).hedgerow.renderer().rungClasses())
    await expect.poll(async () => (await cls()).find((c) => c.kind === 'lorry')?.drawn ?? 0, { timeout: 60_000 }).toBeGreaterThan(0)

    const all = await cls()
    expect(all.length).toBeGreaterThanOrEqual(10)
    for (const c of all) {
      expect(c.wide, `${c.kind} width`).toBeLessThanOrEqual(ROAD)
      if (!FLYING.has(c.kind)) expect(c.wheelVerts, `${c.kind} wheels`).toBeGreaterThan(0)
    }
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i]!, b = all[j]!
        expect(a.verts, `${a.kind} vs ${b.kind} vertex count`).not.toBe(b.verts)
        const same = Math.abs(a.len - b.len) < 0.01 && Math.abs(a.wide - b.wide) < 0.01 && Math.abs(a.high - b.high) < 0.01
        expect(same, `${a.kind} vs ${b.kind} box`).toBe(false)
      }

    // The lorry drives on, so its wheels turn.
    const r0 = (await cls()).find((c) => c.kind === 'lorry')!.roll
    await expect.poll(async () => (await cls()).find((c) => c.kind === 'lorry')!.roll - r0, { timeout: 30_000 }).toBeGreaterThan(0.05)
    expect(errors.filter((e) => /shader|WebGL|GLSL|program/i.test(e))).toEqual([])
  })
