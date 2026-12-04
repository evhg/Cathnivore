import { expect, test } from '@playwright/test'

// Plan item 844: the camera fits the field. In 2D and in 3D the level's playable bounds (window.hedgerow.fit(), the
// lane, plots and depots as drawn; 3D at its home view, leaned to its depots) fill at least 85% of the canvas along its limiting axis, lie wholly inside it, and in 2D
// every depot stands on screen. (Every level's bounds and both fits are unit-tested in tests/hedgerow-fieldfit.test.ts.)
type Box = { x: number; y: number; w: number; h: number }
type Fit = { mode: string; box: Box & { field: Box }; canvas: Box; cover: number }
type HG = { game(): unknown; fit(): Fit | null }

for (const mode of ['2d', '3d'] as const)
  for (const level of mode === '2d' ? [1, 12, 27, 34, 61, 95] : [1, 27, 61])
    test(`${mode}: level ${level}'s field fills its canvas`, async ({ page }) => {
      test.setTimeout(120_000)
      const q = mode === '2d' ? '&2d' : ''
      await page.goto(`/hedgerow/?sandbox=1${q}`)
      await page.evaluate((l) => {
        const stars: Record<string, number> = {}
        for (let i = 1; i < l; i++) stars[String(i)] = 3
        localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { [String(l)]: true }, seen: {}, tips: { all: true } }))
      }, level)
      await page.goto(`/hedgerow/?sandbox=1${q}&level=${level}`)
      await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.fit(), null, { timeout: 90_000 })
      await page.waitForTimeout(mode === '3d' ? 3000 : 800)
      const f = (await page.evaluate(() => (window as unknown as { hedgerow: HG }).hedgerow.fit()))!
      expect(f.mode).toBe(mode)
      expect(f.cover, JSON.stringify(f)).toBeGreaterThanOrEqual(0.85)
      // no plot off screen
      const fl = f.box.field
      expect(fl.x, JSON.stringify(f)).toBeGreaterThanOrEqual(-1)
      expect(fl.y, JSON.stringify(f)).toBeGreaterThanOrEqual(-1)
      expect(fl.x + fl.w, JSON.stringify(f)).toBeLessThanOrEqual(f.canvas.w + 1)
      expect(fl.y + fl.h, JSON.stringify(f)).toBeLessThanOrEqual(f.canvas.h + 1)
      if (mode === '2d') {
        const sheds = await page.evaluate(() => [...document.querySelectorAll('.depot > svg')].map((e) => e.getBoundingClientRect()).filter((b) => b.width).map((b) => ({ x: b.left, y: b.top, r: b.right, b: b.bottom })))
        const vw = page.viewportSize()!
        for (const s of sheds) expect(s.x >= -1 && s.y >= -1 && s.r <= vw.width + 1 && s.b <= vw.height + 1, JSON.stringify(s)).toBe(true)
      }
    })
