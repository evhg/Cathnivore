import { expect, test } from '@playwright/test'

// Plan item 890: on an upright phone the 3D field fills the frame's width, not a band of sky and coast over a field
// stepped back for its depots. The lane's projected box spans 84% of the canvas or more (level 27's lane leaves
// the field's last column of plots; level 34's spans it), and every depot either stands mostly in the frame or its
// count rides a chip at that edge (data-off) pointing out to it, level with it.
type Frame = { w: number; h: number; lane: [number, number, number, number]; depots: Array<{ box: [number, number, number, number]; inside: number }>; top: number | null; hudFoot: number | null }
type HG = { game(): unknown; frame3d(): Frame | null }
for (const level of [27, 34]) {
  test(`the phone's 3D field fills its width and its depots are on screen or pointed to (level ${level})`, async ({ page }) => {
    const vp = page.viewportSize()!
    test.skip(vp.width >= 600 || vp.height <= vp.width, 'an upright phone')
    test.setTimeout(180_000)
    await page.goto('/hedgerow/?sandbox=1')
    await page.evaluate((l) => {
      const stars: Record<string, number> = {}
      for (let i = 1; i < l; i++) stars[String(i)] = 3
      localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { [String(l)]: true }, seen: {}, tips: { all: true } }))
    }, level)
    await page.goto(`/hedgerow/?sandbox=1&level=${level}`)
    await page.waitForFunction(() => !!(window as unknown as { hedgerow3d?: { cath?: unknown } }).hedgerow3d?.cath, null, { timeout: 120_000 })
    await expect.poll(() => page.locator('.gate-plate').count(), { timeout: 60_000 }).toBeGreaterThan(0)
    await page.waitForTimeout(2500)
    const f = (await page.evaluate(() => (window as unknown as { hedgerow: HG }).hedgerow.frame3d()))!
    const [x0, , x1] = f.lane
    expect((Math.min(x1, f.w) - Math.max(x0, 0)) / f.w, JSON.stringify(f.lane)).toBeGreaterThanOrEqual(0.84)
    const plates = await page.locator('.gate-plate').evaluateAll((els) =>
      els.map((e) => ({ lane: Number((e as HTMLElement).dataset.lane ?? 0), off: (e as HTMLElement).dataset.off ?? null, onDepot: e.hasAttribute('data-on-depot'), r: e.getBoundingClientRect().toJSON() as DOMRect })),
    )
    f.depots.forEach((d, lane) => {
      if (d.inside >= 0.5) return
      const p = plates.find((q) => q.lane === lane)
      expect(p, `lane ${lane}'s count`).toBeTruthy()
      const side = (d.box[0] + d.box[2]) / 2 < 0 ? 'left' : 'right'
      expect(p!.off, JSON.stringify(d)).toBe(side)
      // At that edge, whole on screen, and level with the depot (within 120 px: plan item 969 line 5 lets the chip step
      // up to 112 px along the edge to clear the lane and its vehicles, which run beside the depot).
      expect(p!.r.left).toBeGreaterThanOrEqual(0)
      expect(p!.r.right).toBeLessThanOrEqual(vp.width)
      if (side === 'left') expect(p!.r.left).toBeLessThan(40)
      else expect(vp.width - p!.r.right).toBeLessThan(40)
      const cy = (d.box[1] + d.box[3]) / 2 + (f.top ?? 0)
      expect(Math.abs(p!.r.top + p!.r.height / 2 - cy), `${JSON.stringify(p!.r)} vs ${cy}`).toBeLessThan(120)
    })
  })
}
