import { expect, test } from '@playwright/test'

// Plan item 916 (5): Hollowell's depot boards never stand over a tower slot or another depot, sampled over every act 1-4
// level (1-40) in 2D, round 1 under way with a tower on every cell that takes one (scripts/hedgerow-916-sweep.mjs is the
// probe). Before: P l12, l15, l16, l18, l26, l31, l33 and l40 each had a board over a tower (the roof fallback when no
// side was clear, the first row's crowns in the margin, a tiny mouth depot's roof board on the hedge above it).
// Ten levels a test, so the shards share the load.
type Box = { x: number; y: number; w: number; h: number }
// (a board's box is inset 1 px first: sub-pixel slivers where it sits flush beside a tower, D l27's 0.4 px, aren't overlaps)
const ov = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w - 1, b.x + b.w) - Math.max(a.x + 1, b.x)) * Math.max(0, Math.min(a.y + a.h - 1, b.y + b.h) - Math.max(a.y + 1, b.y))

for (const from of [1, 11, 21, 31]) {
  test(`act 1-4 depot boards stand clear of towers and other depots (levels ${from}-${from + 9})`, async ({ page }) => {
    test.setTimeout(240_000)
    const vp = page.viewportSize()!
    const stars = Object.fromEntries(Array.from({ length: 41 }, (_, i) => [String(i + 1), 3]))
    const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
    const bad: string[] = []
    let boards = 0
    for (let level = from; level < from + 10; level++) {
      await page.goto('/hedgerow/?sandbox=1&2d')
      await page.evaluate(([s, t, l]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [String(l)]: true }, seen: {}, tips: t })), [stars, tips, level] as const)
      await page.goto(`/hedgerow/?sandbox=1&2d&level=${level}`)
      await page.waitForFunction(() => !!(window as unknown as { hedgerow?: { game(): unknown } }).hedgerow?.game(), null, { timeout: 60_000 })
      await page.addStyleTag({ content: '#intro { display: none !important; }' })
      await page.evaluate(() => {
        type G = { level: { rows: number; cols: number; towers: string[] } }
        const h = (window as unknown as { hedgerow: { game(): G; place(g: G, k: string, c: number, r: number): unknown; sendWave(g: G, b: boolean): void } }).hedgerow
        const g = h.game()
        for (let r = 0; r < g.level.rows; r++) for (let c = 0; c < g.level.cols; c++) h.place(g, g.level.towers[0]!, c, r)
        h.sendWave(g, true)
      })
      await page.waitForTimeout(1500)
      const f = await page.evaluate(() => {
        const d = (window as unknown as { hedgerow: { field2d(): { towers: Box[] } | null } }).hedgerow.field2d()
        const cv = document.getElementById('canvas')!.getBoundingClientRect()
        const rel = (e: Element | null) => {
          if (!e) return null
          const b = e.getBoundingClientRect()
          return b.width ? { x: b.left - cv.left, y: b.top - cv.top, w: b.width, h: b.height } : null
        }
        const deps = [...document.querySelectorAll('.depot')].map((dep) => ({ board: rel(dep.querySelector('.depot-board')), shed: rel(dep.querySelector(':scope > svg')) }))
        return { deps, towers: d?.towers ?? [] }
      })
      expect(f.towers.length, `level ${level}: towers placed`).toBeGreaterThan(0)
      f.deps.forEach((d, i) => {
        if (!d.board) return
        boards++
        const t = f.towers.filter((tw) => ov(d.board!, tw) > 2)
        const o = f.deps.filter((e, j) => j !== i && e.shed && ov(d.board!, e.shed) > 2)
        if (t.length || o.length) bad.push(`l${level} depot ${i} board ${JSON.stringify(d.board)}: ${t.length} towers, ${o.length} depots`)
      })
    }
    expect(boards, `${vp.width}: boards seen`).toBeGreaterThan(0)
    expect(bad, `${vp.width}x${vp.height}`).toEqual([])
  })
}
