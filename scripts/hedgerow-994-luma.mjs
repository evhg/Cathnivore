// Plan item 994 probe: in ?2d, the field's plots against its lane. For each cell (sandbox, before the first wave, no
// towers), the mean relative luminance of the middle half of the cell as drawn; the plots' mean (cells on a field),
// the lane's (cells on the path), their contrast ratio, and how many distinct crop/bed looks the level paints.
// Usage: BASE=... node scripts/hedgerow-994-luma.mjs <level> [out.png]  (P and D)
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const level = process.argv[2] ?? '27'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [s, o] of [['P', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }], ['D', { viewport: { width: 1440, height: 900 } }]]) {
  const p = await b.newPage(o)
  await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
  await p.evaluate((l) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: 60 }, (_, i) => [String(i + 1), 3])), seenBefore: { [l]: true }, seen: {}, tips: { all: true } })), level)
  await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=${level}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90000 })
  await p.addStyleTag({ content: '#intro { display: none !important; }' })
  await p.waitForTimeout(1500)
  const png = (await p.screenshot()).toString('base64')
  if (process.argv[3]) await p.screenshot({ path: process.argv[3].replace('.png', `-${s}.png`) })
  console.log(s, JSON.stringify(await p.evaluate(async (png) => {
    const h = window.hedgerow, lv = h.game().level, fields = h.fields()
    const img = new Image(); img.src = `data:image/png;base64,${png}`; await img.decode()
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }); const g = c.getContext('2d'); g.drawImage(img, 0, 0)
    const d = g.getImageData(0, 0, img.width, img.height).data
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
    const cv = document.querySelector('#canvas').getBoundingClientRect()
    const a = h.cellCenter(0, 0), z = h.cellCenter(1, 0), cell = Math.abs(z.x - a.x)
    // every cell along the lane's waypoints, past its first two (the depot's gate and the waiting queue)
    const lane = new Set()
    for (const path of [lv.path, lv.path2]) {
      if (!path) continue
      const cells = []
      for (let i = 1; i < path.length; i++) {
        const [a0, b0] = path[i - 1], [a1, b1] = path[i]
        const n = Math.max(Math.abs(a1 - a0), Math.abs(b1 - b0))
        for (let k = 0; k < n; k++) cells.push(`${Math.round(a0 + ((a1 - a0) * k) / n)},${Math.round(b0 + ((b1 - b0) * k) / n)}`)
      }
      cells.slice(2).forEach((k) => lane.add(k))
    }
    const tow = new Set((h.game().towers ?? []).map((t) => `${t.col},${t.row}`))
    const mean = (cc, rr) => {
      const m = h.cellCenter(cc, rr); let t = 0, n = 0
      const x0 = Math.round(cv.left + m.x - cell / 4), y0 = Math.round(cv.top + m.y - cell / 4)
      for (let y = y0; y < y0 + cell / 2; y++) for (let x = x0; x < x0 + cell / 2; x++) { const i = (y * img.width + x) * 4; if (i < 0 || i >= d.length) continue; t += 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]); n++ }
      return n ? t / n : null
    }
    let ps = 0, pn = 0, ls = 0, ln = 0
    for (let rr = 0; rr < lv.rows; rr++) for (let cc = 0; cc < lv.cols; cc++) {
      const k = `${cc},${rr}`; if (tow.has(k)) continue
      const v = mean(cc, rr); if (v === null) continue
      if (lane.has(k)) { ls += v; ln++ } else if (fields[rr][cc] >= 0) { ps += v; pn++ }
    }
    const P = ps / pn, L = ls / ln
    return { plots: +P.toFixed(4), lane: +L.toFixed(4), ratio: +((Math.max(P, L) + 0.05) / (Math.min(P, L) + 0.05)).toFixed(2), n: [pn, ln], cell: Math.round(cell) }
  }, png)))
  await p.close()
}
await b.close()
