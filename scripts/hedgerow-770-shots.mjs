// Plan item 770: Hedgerow's 2D Saltmarsh (level 27) at P and D, the field before any tower, into <out>/<tag>-<P|D>.png;
// logs each empty plot's mean luma (sRGB Rec. 601, 0-1) and its 60x60 window's variance, and the bridge's box.
//   npm run build:site && npx vite preview --outDir dist-site --port 4192 &   then   node scripts/hedgerow-770-shots.mjs http://localhost:4192 <out> <tag>
import { chromium } from '@playwright/test'
const [base, out, tag] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [n, w, h, touch] of [['P', 390, 844, true], ['D', 1440, 900, false]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, deviceScaleFactor: 1 })).newPage()
  await p.goto(`${base}/hedgerow/`)
  await p.evaluate(() => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i + 1, 3])), seenBefore: { 21: true, 27: true } })))
  await p.goto(`${base}/hedgerow/?sandbox=1&level=27&2d`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
  await p.waitForTimeout(2500)
  const m = await p.evaluate(() => {
    const cv = document.querySelector('canvas')
    const g = window.hedgerow.game()
    const r = cv.getBoundingClientRect()
    return { canvas: [r.x, r.y, r.width, r.height], cols: g.level.cols, rows: g.level.rows, ds: { ...cv.dataset } }
  })
  console.log(n, JSON.stringify(m).slice(0, 200))
  // Each non-lane cell's middle 60%: its mean luma (sRGB Rec. 709, 0-1) and luma spread (sd), straight off the 2D canvas.
  console.log(n, 'plots', JSON.stringify(await p.evaluate(() => {
    const hg = window.hedgerow, g = hg.game(), v = hg.renderer().view
    const cv = document.querySelector('canvas'), dpr = cv.width / cv.getBoundingClientRect().width
    const cx = cv.getContext('2d')
    const lane = new Set([...(g.level.path ?? []), ...(g.level.path2 ?? [])].map(([c, r]) => `${Math.round(c)},${Math.round(r)}`))
    const out = []
    for (let r = 0; r < g.level.rows; r++) for (let c = 0; c < g.level.cols; c++) {
      if (lane.has(`${c},${r}`)) continue
      const s = v.cellSize, x = (v.offX + c * s + s * 0.2) * dpr, y = (v.offY + r * s + s * 0.2) * dpr, w = s * 0.6 * dpr
      const d = cx.getImageData(Math.round(x), Math.round(y), Math.round(w), Math.round(w)).data
      let sum = 0, sq = 0, k = 0
      for (let i = 0; i < d.length; i += 4) { const l = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; sum += l; sq += l * l; k++ }
      const mean = sum / k
      out.push([c, r, +mean.toFixed(3), +Math.sqrt(sq / k - mean * mean).toFixed(3)])
    }
    const means = out.map((o) => o[2]).sort((a, b) => a - b)
    return { cells: out.length, min: means[0], median: means[means.length >> 1], under30: means.filter((m) => m < 0.3).length, sds: out.map((o) => o[3]) }
  })))
  await p.screenshot({ path: `${out}/${tag}-${n}.png` })
  // and the swing bridge open (the tick moved into its open window; the game is paused in the sandbox before Go)
  const opened = await p.evaluate(() => {
    const g = window.hedgerow.game()
    const b = (g.level.setPieces ?? []).find((x) => x.kind === 'bridge')
    if (!b) return false
    g.tick = Math.round((b.period - b.open / 2) * 30)
    return true
  })
  if (opened) { await p.waitForTimeout(800); await p.screenshot({ path: `${out}/${tag}-${n}-open.png` }) }
  await p.context().close()
}
await b.close()
