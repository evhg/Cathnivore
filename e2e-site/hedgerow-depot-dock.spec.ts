import { expect, test } from '@playwright/test'

// Plan item 838: at the depot the TO GO board, the queue's count chip and the towers don't pile into one knot. On a
// phone (2D) the board docks beside its building, off the field (l34 P's lower board stood over the field's foot, on a
// tower, every frame of a round); under a mouth depot it reads on one line (l27 P's rose over the Radio Mast); the
// queue's chip keeps off the depot and its rep; every chip and badge lies inside the viewport.
// (D l27's mouth depot has no margin under it: its board stands centred on its roof over its own lane. The Radio
// Mast's box beside it, wider than its cell, already reaches over the depot itself, so boards meet towers isn't
// asserted there.)
const stars = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [String(i + 1), 3]))
const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
type Box = { x: number; y: number; w: number; h: number }

for (const level of [27, 34]) {
  test(`level ${level}, round 18: the depot's board, its queue's chip and the towers stay apart`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/hedgerow/?sandbox=1&2d')
    await page.evaluate(([s, t, l]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [l]: true }, seen: {}, tips: t })), [stars, tips, level] as const)
    await page.goto(`/hedgerow/?sandbox=1&2d&level=${level}`)
    await page.waitForFunction(() => !!(window as unknown as { hedgerow?: { game: () => unknown } }).hedgerow?.game(), null, { timeout: 90_000 })
    await page.addStyleTag({ content: '#intro { display: none !important; }' })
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
    const phone = page.viewportSize()!.width < 600
    const ov = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)) > 2
    for (let i = 0; i < 4; i++) {
      await page.waitForTimeout(1500)
      const f = await page.evaluate(() => {
        const d = (window as unknown as { hedgerow: { field2d: () => { chips?: Box[]; badges?: Box[]; towers?: Box[] } } }).hedgerow.field2d()
        const cv = document.getElementById('canvas')!.getBoundingClientRect()
        const rel = (e: Element) => { const b = e.getBoundingClientRect(); return b.width ? { x: b.left - cv.left, y: b.top - cv.top, w: b.width, h: b.height } : null }
        const all = (q: string) => [...document.querySelectorAll(q)].map(rel).filter((b): b is Box => !!b)
        return { boards: all('.depot-board'), sheds: all('.depot > svg'), reps: all('.depot-rep'), chips: d.chips ?? [], badges: d.badges ?? [], towers: d.towers ?? [], dx: cv.left, dy: cv.top, vw: innerWidth, vh: innerHeight }
      })
      expect(f.boards.length).toBeGreaterThan(0)
      const mouthD = level === 27 && !phone
      if (!mouthD) for (const b of f.boards) expect(f.towers.filter((t) => ov(b, t)), `board ${JSON.stringify(b)} on a tower`).toEqual([])
      for (const c of f.chips) {
        expect([...f.sheds, ...f.reps, ...f.boards].filter((s) => ov(c, s)), `chip ${JSON.stringify(c)} on a depot`).toEqual([])
        for (const b of f.boards) expect(ov(c, b)).toBe(false)
      }
      for (const q of [...f.chips, ...f.badges]) {
        expect(q.x + f.dx).toBeGreaterThanOrEqual(0)
        expect(q.y + f.dy).toBeGreaterThanOrEqual(0)
        expect(q.x + q.w + f.dx).toBeLessThanOrEqual(f.vw)
        expect(q.y + q.h + f.dy).toBeLessThanOrEqual(f.vh)
      }
      // the boards lie wholly on screen
      for (const b of f.boards) expect(b.x + f.dx >= 0 && b.y + f.dy >= 0 && b.x + b.w + f.dx <= f.vw && b.y + b.h + f.dy <= f.vh).toBe(true)
    }
  })
}
