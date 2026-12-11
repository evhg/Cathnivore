// Plan item 974: the 2D field's road against its plots: the mean relative luminance of every lane cell's middle and of
// every placeable plot's middle (the inner 40% of each cell, before any round), and their contrast ratio, per level.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const levels = (process.env.LEVELS ?? '3,12,21,27,34,45,52,62,75,88').split(',').map(Number)
const [W, H] = (process.env.SIZE ?? '1440x900').split('x').map(Number)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: W, height: H } })
await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
await p.evaluate(() => { const s = {}; for (let i = 1; i <= 100; i++) s[i] = true; localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: {}, seenBefore: s, tips: { all: true } })) })
const rows = []
for (const lv of levels) {
  await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=${lv}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
  await p.waitForTimeout(1500)
  const r = await p.evaluate(() => {
    const hg = window.hedgerow, g = hg.game(), lvl = g.level
    const cv = document.getElementById('canvas')
    const cr = cv.getBoundingClientRect()
    const k = cv.width / cr.width
    const ctx = cv.getContext('2d')
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
    const lum = (x, y, w, h) => {
      const d = ctx.getImageData(Math.round((x - cr.left) * k), Math.round((y - cr.top) * k), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))).data
      let s = 0, n = 0
      for (let i = 0; i < d.length; i += 4) { s += 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]); n++ }
      return s / n
    }
    const lane = new Set()
    for (const path of [lvl.path, lvl.path2].filter(Boolean)) for (let i = 1; i < path.length; i++) {
      const [a, c] = [path[i - 1], path[i]]
      const steps = Math.max(Math.abs(c[0] - a[0]), Math.abs(c[1] - a[1]))
      for (let t = 0; t <= steps; t++) lane.add(`${a[0] + Math.sign(c[0] - a[0]) * t},${a[1] + Math.sign(c[1] - a[1]) * t}`)
    }
    const c0 = hg.cellCenter(0, 0), c1 = hg.cellCenter(1, 0)
    const cell = Math.abs(c1.x - c0.x)
    const mid = (x, y) => lum(x - cell * 0.2, y - cell * 0.2, cell * 0.4, cell * 0.4)
    let road = 0, nr = 0
    for (const key of lane) { const [c, rr] = key.split(',').map(Number); const q = hg.cellCenter(c, rr); if (!q || q.x < cr.left || q.x > cr.right || q.y < cr.top || q.y > cr.bottom) continue; road += mid(q.x, q.y); nr++ }
    let plot = 0, np = 0
    // A barn's cell can't be built on (engine barnAt), so it is a farmyard, not a plot
    const barn = (lvl.barns ?? []).map(([c, rr]) => hg.cellCenter(c, rr))
    for (const bx of hg.plotBoxes()) { const x = bx.x + bx.w / 2, y = bx.y + bx.h / 2; if (barn.some((q) => Math.abs(q.x - x) < cell / 2 && Math.abs(q.y - y) < cell / 2)) continue; plot += mid(x, y); np++ }
    road /= nr; plot /= np
    return { road: +road.toFixed(3), plot: +plot.toFixed(3), ratio: +((Math.max(road, plot) + 0.05) / (Math.min(road, plot) + 0.05)).toFixed(2), nr, np }
  })
  rows.push({ lv, ...r })
  console.log(lv, JSON.stringify(r))
  if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/road974-${lv}.png` })
}
await b.close()
