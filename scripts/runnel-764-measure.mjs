// Plan item 764: is any 200x200 window of the valley outside the board one flat stripe pattern? For each window (50 px
// steps) with under 10% of it on a tile, measures the spread of its 8 x 8 blocks' mean colours; prints the
// poorest windows. Usage (a dist-site preview on :4186): node scripts/runnel-764-measure.mjs [shot.png ...]
// With PNGs, the board's tiles are read from the live page at 1440x900 and the PNGs measured against them.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'

const base = process.env.BASE ?? 'http://localhost:4186'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
await p.goto(`${base}/runnel/?nohelp&sky=${process.env.SKY ?? 'noon,clear'}`)
await p.waitForSelector('#board polygon.tile')
await p.waitForTimeout(1500)
const shots = process.argv.slice(2)
const pngs = shots.length ? shots.map((f) => readFileSync(f).toString('base64')) : [(await p.screenshot()).toString('base64')]
for (const [i, png] of pngs.entries()) {
  const r = await p.evaluate(async (png) => {
    const img = new Image()
    img.src = `data:image/png;base64,${png}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width; c.height = img.height
    const g = c.getContext('2d')
    g.drawImage(img, 0, 0)
    const sx = img.width / innerWidth
    const polys = [...document.querySelectorAll('#board polygon.tile')].map((t) => {
      const m = t.getScreenCTM()
      return [...t.points].map((q) => new DOMPoint(q.x, q.y).matrixTransform(m))
    })
    const inside = (x, y) => polys.some((P) => {
      let s = false
      for (let a = 0, z = P.length - 1; a < P.length; z = a++)
        if ((P[a].y > y) !== (P[z].y > y) && x < ((P[z].x - P[a].x) * (y - P[a].y)) / (P[z].y - P[a].y) + P[a].x) s = !s
      return s
    })
    const v = document.querySelector('svg.valley').getBoundingClientRect()
    const out = []
    for (let y = v.top + 14; y + 200 <= v.bottom - 14; y += 50)
      for (let x = v.left + 14; x + 200 <= v.right - 14; x += 50) {
        let on = 0, n = 0
        for (let yy = y; yy < y + 200; yy += 10) for (let xx = x; xx < x + 200; xx += 10) { n++; if (inside(xx, yy)) on++ }
        if (on / n >= 0.1) continue
        const d = g.getImageData(Math.round(x * sx), Math.round(y * sx), Math.round(200 * sx), Math.round(200 * sx)).data
        // A stripe pattern's edges all run one way: the share of the window's gradient energy in its strongest of 8
        // orientations (folded over 180 degrees) is near 1 for furrows alone, and falls as trees, water and keeps
        // add edges every way.
        const w = Math.round(200 * sx)
        const L = (xx, yy) => { const k = (yy * w + xx) * 4; return 0.3 * d[k] + 0.59 * d[k + 1] + 0.11 * d[k + 2] }
        const hist = new Array(8).fill(0)
        for (let yy = 1; yy < w - 1; yy++) for (let xx = 1; xx < w - 1; xx++) {
          const gx = L(xx + 1, yy) - L(xx - 1, yy), gy = L(xx, yy + 1) - L(xx, yy - 1), m = Math.hypot(gx, gy)
          if (m < 4) continue
          hist[Math.floor((((Math.atan2(gy, gx) + Math.PI) % Math.PI) / Math.PI) * 8) % 8] += m
        }
        const sum = hist.reduce((a, v) => a + v, 0) || 1
        // (neighbouring bins merged, so a stripe straddling two bins still reads as one direction)
        const dom = Math.max(...hist.map((v, j) => v + hist[(j + 1) % 8])) / sum
        out.push({ x: Math.round(x), y: Math.round(y), dom: Math.round(dom * 100) / 100 })
      }
    return out.sort((a, b) => b.dom - a.dom)
  }, png)
  console.log(shots[i] ?? 'live', 'windows', r.length, 'poorest', JSON.stringify(r.slice(0, 6)))
}
await b.close()
