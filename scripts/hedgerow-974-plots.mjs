import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
await p.evaluate(() => { const s = {}; for (let i = 1; i <= 100; i++) s[i] = true; localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: {}, seenBefore: s, tips: { all: true } })) })
for (const lv of (process.env.LEVELS ?? '34,62,88').split(',')) {
  await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=${lv}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
  await p.waitForTimeout(1500)
  const r = await p.evaluate(() => {
    const hg = window.hedgerow, g = hg.game(), lvl = g.level
    const cv = document.getElementById('canvas'), cr = cv.getBoundingClientRect(), k = cv.width / cr.width, ctx = cv.getContext('2d')
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
    const lum = (x, y, w, h) => { const d = ctx.getImageData(Math.round((x - cr.left) * k), Math.round((y - cr.top) * k), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))).data; let s = 0, n = 0; for (let i = 0; i < d.length; i += 4) { s += 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]); n++ } return s / n }
    const c0 = hg.cellCenter(0, 0), c1 = hg.cellCenter(1, 0), cell = Math.abs(c1.x - c0.x)
    const t = lvl.terrain ?? { high: [], water: [] }
    const out = []
    for (let r = 0; r < lvl.rows; r++) for (let c = 0; c < lvl.cols; c++) {
      const q = hg.cellCenter(c, r)
      if (!hg.plotBoxes().some((bx) => q.x > bx.x && q.x < bx.x + bx.w && q.y > bx.y && q.y < bx.y + bx.h)) continue
      const kind = t.high.some(([a, b]) => a === c && b === r) ? 'high' : t.water.some(([a, b]) => a === c && b === r) ? 'water' : 'plain'
      out.push([c, r, kind, +lum(q.x - cell * 0.2, q.y - cell * 0.2, cell * 0.4, cell * 0.4).toFixed(3)])
    }
    const by = {}; for (const o of out) { by[o[2]] ??= []; by[o[2]].push(o[3]) }
    return { summary: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, [v.length, +(v.reduce((a, b) => a + b) / v.length).toFixed(3)]])), top: out.sort((a, b) => b[3] - a[3]).slice(0, 10) }
  })
  console.log(lv, JSON.stringify(r))
}
await b.close()
