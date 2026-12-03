// Plan item 806 probe: samples the 2D field's labels mid-round (gains, text floats, convoy badges, depot plates, Cath's
// line) and prints every pair of boxes that meet. node scripts/hedgerow-806-probe.mjs (preview on URL, default :4190)
import { chromium } from '@playwright/test'
const base = process.env.URL ?? 'http://localhost:4190'
const b = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
const stars = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [String(i + 1), 3]))
const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
const meet = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
for (const [name, vw, vh, lvl] of [['P34', 390, 844, 34], ['D34', 1440, 900, 34], ['P27', 390, 844, 27], ['D27', 1440, 900, 27]]) {
  const p = await b.newPage({ viewport: { width: vw, height: vh } })
  await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
  await p.evaluate(([s, t, l]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [l]: true }, seen: {}, tips: t })), [stars, tips, lvl])
  await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=${lvl}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90000 })
  await p.addStyleTag({ content: '#intro { display: none !important; }' })
  await p.evaluate(() => {
    const h = window.hedgerow; const g = h.game()
    const path = [...g.level.path, ...(g.level.path2 ?? [])]
    const near = (c, r) => Math.min(...path.map(([pc, pr]) => Math.abs(pc - c) + Math.abs(pr - r)))
    const spots = []
    for (let r = 0; r < g.level.rows; r++) for (let c = 0; c < g.level.cols; c++) spots.push([near(c, r), c, r])
    spots.sort((a, b) => a[0] - b[0] || a[1] - b[1])
    let n = 0
    for (const [, c, r] of spots) { if (n >= 12) break; if (h.place(g, g.level.towers[n % g.level.towers.length], c, r).ok) n++ }
    h.arm?.(g); for (let i = 0; i < 4; i++) h.sendWave(g, true)
  })
  const hits = new Map(); let maxGains = 0; let samples = 0
  for (let i = 0; i < 30; i++) {
    await p.waitForTimeout(400)
    const f = await p.evaluate(() => {
      const h = window.hedgerow; const r = h.renderer(); const d = h.field2d()
      const c = document.getElementById('canvas').getBoundingClientRect()
      const bark = document.querySelector('.cath-bark:not([hidden]):not(.leaving)')
      const br = bark?.getBoundingClientRect()
      const q = r.shownQueue
      const d2 = window.hedgerow.field2d()
      const coins = [...document.querySelectorAll('.coin-fly')].map((e) => e.getBoundingClientRect()).filter((r) => r.width).map((r) => ({ x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }))
      return { chips: d2.chips ?? [], coins, gains: r.gainRects(), floats: r.floatRects(), badges: d.badges, depots: d.depots, plates: q?.plates ?? [], say: br && br.width ? [{ x: br.left - c.left, y: br.top - c.top, w: br.width, h: br.height }] : [] }
    })
    samples++
    maxGains = Math.max(maxGains, f.gains.filter((g) => !g.fading).length)
    const all = Object.entries(f).flatMap(([k, v]) => v.map((x) => ({ k, ...x })))
    for (let a = 0; a < all.length; a++) for (let c = a + 1; c < all.length; c++) {
      const A = all[a], B = all[c]
      if (A.k === B.k && (A.k === 'depots' || A.k === 'plates' || A.k === 'coins' || A.k === 'chips')) continue
      if (meet(A, B)) { const key = [A.k, B.k].sort().join('/'); hits.set(key, (hits.get(key) ?? 0) + 1) }
    }
  }
  console.log(name, 'samples', samples, 'max standing gains', maxGains, JSON.stringify(Object.fromEntries(hits)))
  await p.close()
}
await b.close()
