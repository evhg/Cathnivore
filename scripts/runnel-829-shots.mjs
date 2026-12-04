// Plan item 829: real water in the channels. Shots P/D, light and dark, nearly solved and solved, a zoom on a wet
// channel, and a probe: the contrast of each wet channel's water against the watered field it runs into (solved).
// Usage: preview dist-site on :4180; OUT=<dir> TAG=before node scripts/runnel-829-shots.mjs
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const base = process.env.BASE ?? 'http://localhost:4180'
const out = process.env.OUT ?? 'e2e/screenshots/r829'
const tag = process.env.TAG ?? 'now'
const motion = process.env.MOTION ?? 'reduce'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const sizes = { D: { viewport: { width: 1440, height: 900 } }, P: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } }
// Each watered field's water: the middle of its spoke's water line, against the field's plot just beside the line.
async function contrast(p) {
  // the field's ground: its crop, tufts and flowers hidden for the reading (a daisy is not the field)
  await p.addStyleTag({ content: '.cell.field.wet > :not(.tile, .tile-side, .piece-clip) { visibility: hidden !important }' })
  await p.waitForTimeout(150)
  const png = (await p.screenshot()).toString('base64')
  await p.evaluate(() => document.head.lastElementChild.remove())
  return p.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
    const g = c.getContext('2d'); g.drawImage(img, 0, 0)
    const k = img.width / innerWidth
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
    const Y = (x, y) => { const d = g.getImageData(Math.round(x * k) - 2, Math.round(y * k) - 2, 5, 5).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]); return s / (d.length / 4) }
    const ratios = [], ys = [], marks = []
    for (const cell of document.querySelectorAll('.cell.field.wet:not(.reservoir)')) {
      const w = cell.querySelector('.water')
      if (!w) continue
      const m = w.getScreenCTM()
      const pt = (x, y) => new DOMPoint(x, y).matrixTransform(m)
      const x1 = +w.getAttribute('x1'), y1 = +w.getAttribute('y1'), x2 = +w.getAttribute('x2'), y2 = +w.getAttribute('y2')
      // a point on the water near the plot's rim, and one on the plot beside the channel (past the trench's half-width)
      // the water: three points across the spoke's middle; the field: its face either side of the spoke, past the
      // trench (at 0.8 of the plot's radius out, square to the spoke), the lighter of the two (the worse case)
      const wx = (x1 + x2) / 2, wy = (y1 + y2) / 2
      const L = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / L, ny = (x2 - x1) / L
      const S = Math.hypot(x1, y1) / 0.58
      const a = pt(wx, wy), a1 = pt(wx + nx * 3.5, wy + ny * 3.5), a2 = pt(wx - nx * 3.5, wy - ny * 3.5)
      const yw = (Y(a.x, a.y) + Y(a1.x, a1.y) + Y(a2.x, a2.y)) / 3
      const ux = (x2 - x1) / L, uy = (y2 - y1) / L
      // the face: eight spots round the plot (square-ish to the spoke and behind it), the median (a daisy or a crop
      // leaf on one spot doesn't count as the field)
      const fs = []
      for (const deg of [60, 85, 110, 140, 220, 250, 275, 300]) {
        const r = (deg * Math.PI) / 180, c = Math.cos(r), sn = Math.sin(r)
        const q = pt((ux * c - uy * sn) * S * 0.72, (uy * c + ux * sn) * S * 0.72)
        fs.push(Y(q.x, q.y)); marks.push([q.x, q.y])
      }
      fs.sort((a, b) => a - b)
      const yf = (fs[3] + fs[4]) / 2
      marks.push([a.x, a.y])
      ratios.push((Math.max(yw, yf) + 0.05) / (Math.min(yw, yf) + 0.05)); ys.push([yw.toFixed(3), yf.toFixed(3)])
    }
    ratios.sort((a, b) => a - b)
    return { n: ratios.length, min: ratios[0], median: ratios[Math.floor(ratios.length / 2)], ys: ys.map((y, i) => y.join(',') + '=' + ((Math.max(+y[0], +y[1]) + 0.05) / (Math.min(+y[0], +y[1]) + 0.05)).toFixed(1)).join(' '), marks }
  }, png)
}
const results = {}
for (const [s, opts] of Object.entries(sizes)) {
  for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ ...opts, colorScheme: scheme, reducedMotion: motion })
    const p = await ctx.newPage()
    await p.goto(`${base}/runnel/`)
    await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, climbDone: true, seenHelp: true })))
    await p.goto(`${base}/runnel/?nohelp&shotsolve`); await p.waitForTimeout(1800)
    await p.screenshot({ path: `${out}/${tag}-${s}-${scheme}-near.png` })
    // zoom: the first wet hub or bend, at 3x its box
    const box = await p.evaluate(() => { const c = [...document.querySelectorAll('.cell.wet:not(.field)')][2]; const r = c?.getBoundingClientRect(); return r && { x: r.left - r.width * 0.6, y: r.top - r.height * 0.6, width: r.width * 2.2, height: r.height * 2.2 } })
    if (box) await p.screenshot({ path: `${out}/${tag}-${s}-${scheme}-zoom.png`, clip: box })
    await p.goto(`${base}/runnel/?nohelp&shotwin`); await p.waitForTimeout(2800)
    await p.screenshot({ path: `${out}/${tag}-${s}-${scheme}-solved.png` })
    results[`${s}-${scheme}`] = await contrast(p)
    if (process.env.MARK) {
      await p.evaluate((pts) => { for (const [x, y] of pts) { const d = document.createElement('div'); d.style.cssText = `position:fixed;left:${x - 3}px;top:${y - 3}px;width:6px;height:6px;border:1px solid red;z-index:99999;pointer-events:none`; document.body.append(d) } }, results[`${s}-${scheme}`].marks)
      await p.screenshot({ path: `${out}/${tag}-${s}-${scheme}-mark.png` })
    }
    await ctx.close()
  }
}
for (const [k, r] of Object.entries(results)) console.log(k.padEnd(10), 'fields', r.n, 'min', r.min?.toFixed(2), 'median', r.median?.toFixed(2), r.ys)
await browser.close()
