import { expect, test, type Page } from '@playwright/test'

// Plan item 884: a gain flies to the purse as coins instead of standing on the field as '+N'. Mid-round on level 27
// (the sandbox, twelve towers, eight rounds sent), at most 2 reward numbers stand on the field at once (2D at P and
// D, 3D at D), coins land on the purse, and every rise in the Marks moves the purse's counter within 600 ms.
type R = { x: number; y: number; w: number; h: number }
type HG = {
  game(): { level: { path: number[][]; path2?: number[][]; rows: number; cols: number; towers: string[] }; marks: number }
  place(g: unknown, kind: string, c: number, r: number): { ok: boolean }
  arm?(g: unknown): void
  sendWave(g: unknown, forced?: boolean): void
  renderer(): { gainRects?(): R[] } | null
  callouts(): { callouts: Array<R & { text: string }>; marks: R[] } | null
}

async function field(page: Page, threeD: boolean): Promise<void> {
  const stars = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [String(i + 1), 3]))
  const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
  const q = threeD ? '' : '&2d'
  await page.goto(`/hedgerow/?sandbox=1${q}`)
  await page.evaluate(([s, t]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { 27: true }, seen: {}, tips: t })), [stars, tips] as const)
  await page.goto(`/hedgerow/?sandbox=1${q}&level=27`)
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 120_000 })
  await page.addStyleTag({ content: '#intro { display: none !important; }' })
  await page.evaluate(() => {
    const h = (window as unknown as { hedgerow: HG }).hedgerow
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
    h.arm?.(g)
    // The counter's lag behind the Marks, watched every frame: a rise starts a clock, the counter's next change stops it.
    const w = window as unknown as { purseLag: number[] }
    w.purseLag = []
    const purse = document.getElementById('hud-marks')!
    let marks = h.game().marks
    let shown = purse.textContent
    let since: number | null = null
    const tick = () => {
      const now = performance.now()
      const m = h.game().marks
      if (m > marks && since === null) since = now
      marks = m
      if (purse.textContent !== shown) {
        shown = purse.textContent
        if (since !== null) w.purseLag.push(now - since)
        since = null
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    for (let i = 0; i < 8; i++) h.sendWave(h.game(), true)
  })
}

for (const threeD of [false, true]) {
  test(`level 27 mid-round (${threeD ? '3D' : '2D'}): gains fly to the purse, at most 2 numbers on the field`, async ({ page }, info) => {
    test.skip(threeD && info.project.name !== 'site-desktop', '3D at D only (headless WebGL is slow)')
    test.setTimeout(240_000)
    await field(page, threeD)
    let most = 0
    for (let i = 0; i < (threeD ? 14 : 24); i++) {
      await page.waitForTimeout(threeD ? 1000 : 400)
      const n = await page.evaluate(() => {
        const h = (window as unknown as { hedgerow: HG }).hedgerow
        const c = h.callouts()
        if (c) return c.callouts.filter((x) => /^\+\d/.test(x.text)).length + c.marks.length
        return h.renderer()?.gainRects?.().length ?? 0
      })
      most = Math.max(most, n)
    }
    const r = await page.evaluate(() => ({
      coins: Number(document.getElementById('stage')!.dataset.coins ?? 0),
      lag: (window as unknown as { purseLag: number[] }).purseLag,
    }))
    expect(most, 'reward numbers standing at once').toBeLessThanOrEqual(2)
    // 3D under SwiftShader runs a coin's 0.46 s flight over a few frames, so fewer land in the window.
    expect(r.coins, 'coins landed on the purse').toBeGreaterThan(threeD ? 0 : 3)
    expect(r.lag.length, 'the Marks rose').toBeGreaterThan(threeD ? 0 : 3)
    // and a frame alone can take 300 ms+.
    expect(Math.max(...r.lag), 'the counter follows a gain').toBeLessThanOrEqual(threeD ? 1200 : 600)
  })
}
