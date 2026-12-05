import { expect, test } from '@playwright/test'

// Plan item 845: one label layer. In a sandbox l27 and l34 at round 18 (2D, P and D) Cath's line never covers a
// depot's TO GO board, its rep, a gate plate or a count badge (l34 P: 'Look at them go!' hid '122 TO GO' down to
// '122 T'), and no two depot boards meet. `window.hedgerow.labels()` lists every label as drawn.
const stars = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [String(i + 1), 3]))
const tips = Object.fromEntries('ambush boss-move bridge build down early hero knock neighbours neighbours-intro pie pie-ready pop post-uncovered rally rally-intro send showdown spec upgrade x5'.split(' ').map((k) => [k, true]))
type L = { kind: string; x: number; y: number; w: number; h: number }
const meet = (a: L, b: L) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)) > 1

for (const level of [27, 34]) {
  test(`level ${level}, round 18: Cath's line keeps off every counter`, async ({ page }) => {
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
    let spoke = 0
    for (let i = 0; i < 4; i++) {
      await page.waitForTimeout(1500)
      await page.evaluate(() => {
        document.getElementById('bubble')!.hidden = true
        return (window as unknown as { hedgerow: { testBark: (k: string) => boolean } }).hedgerow.testBark('combo')
      })
      await page.waitForTimeout(500)
      const { ls, scenery } = await page.evaluate(() => {
        const h = (window as unknown as { hedgerow: { testBark: (k: string) => boolean; labels: () => L[]; bark: () => { scenery: L[] } | null } }).hedgerow
        document.getElementById('bubble')!.hidden = true
        return { ls: h.labels(), scenery: h.bark()?.scenery ?? [] }
      })
      if (process.env.SHOT_DIR && i === Number(process.env.SHOT_AT ?? 3)) await page.screenshot({ path: `${process.env.SHOT_DIR}/l${level}-${page.viewportSize()!.width < 600 ? 'P' : 'D'}.png` })
      const say = ls.filter((l) => l.kind === 'say')
      spoke += say.length
      const counters = ls.filter((l) => ['board', 'rep', 'plate', 'badge'].includes(l.kind))
      for (const s of say) expect(counters.filter((c) => meet(s, c)), `say ${JSON.stringify(s)}`).toEqual([])
      // Plan item 837 (hedge-l34-2d-D: 'Look at them go!' over the lock): and off the level's landmarks
      for (const s of say) expect(scenery.filter((c) => meet(s, c)), `say on a landmark ${JSON.stringify(s)}`).toEqual([])
      // Plan item 845: a lane's count badge on the canvas lies on no plot bed (l27 D: '185 | 106 52 9' across the
      // right-hand beds), and a docked phone board stands clear of its depot's rep (l27 P: the board sat mid-facade,
      // over HOLLOWELL, the rep drawn over its digits: a CSS rule outranked the 'under' dock). (Inset 3 px: D l34's big LED
      // strip ends at the rep's box corner, his figure clear of its text.)
      const beds = await page.evaluate(() => (window as unknown as { hedgerow: { beds: () => L[] } }).hedgerow.beds())
      for (const b of ls.filter((l) => l.kind === 'badge')) expect(beds.filter((p) => meet(b, p)), `badge on beds ${JSON.stringify(b)}`).toEqual([])
      for (const b of ls.filter((l) => l.kind === 'board')) expect(ls.filter((r) => r.kind === 'rep' && meet(b, { ...r, x: r.x + 3, y: r.y + 3, w: r.w - 6, h: r.h - 6 })), `board on a rep ${JSON.stringify(b)}`).toEqual([])
      // and no two labels meet but a rep at his own board's corner (the round's rosette sat on a lane badge at l27 D)
      // (a rosette's box inset 4 px: its ribbon's edge is transparent, and a board grows a few px as the next round goes)
      const ins = (l: L) => (l.kind === 'rosette' ? { ...l, x: l.x + 4, y: l.y + 4, w: l.w - 8, h: l.h - 8 } : l)
      const area = (p: L, q: L) => { const a = ins(p), b = ins(q); return Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)) }
      const clash: string[] = []
      for (let a = 0; a < ls.length; a++)
        for (let b = a + 1; b < ls.length; b++) {
          const pair = [ls[a]!.kind, ls[b]!.kind].sort().join('x')
          if (pair !== 'boardxrep' && area(ls[a]!, ls[b]!) > 4) clash.push(`${pair} ${JSON.stringify([ls[a], ls[b]])}`)
        }
      expect(clash).toEqual([])
      const boards = ls.filter((l) => l.kind === 'board')
      for (let a = 0; a < boards.length; a++) for (let b = a + 1; b < boards.length; b++) expect(meet(boards[a]!, boards[b]!)).toBe(false)
    }
    // (on a phone a full field and foot keep her quiet rather than cover a tower or a counter: plan1205e, 866)
    if (page.viewportSize()!.width >= 600) expect(spoke).toBeGreaterThan(0)
  })
}
