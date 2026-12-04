// Plan item 841: the 2D field as a painted patchwork. On a level's bare field (no towers) at P and D: each field's mean
// relative luminance, the mean difference between orthogonally adjacent fields (as a share of the brighter), and the
// ground's mean HSL saturation over non-lane cells. Shots go to OUT.
// BASE=http://localhost:4180 OUT=dir LEVELS=27,12 node scripts/hedgerow-841-measure.mjs <tag>
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const tag = process.argv[2] ?? 'm'
const base = process.env.BASE ?? 'http://localhost:4180'
const out = process.env.OUT ?? 'e2e/screenshots/h841'
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const SIZES = { D: { viewport: { width: 1440, height: 900 } }, P: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } }
const only = process.env.ONLY
for (const lvl of (process.env.LEVELS ?? '27,12,34').split(',').map(Number))
  for (const [s, o] of Object.entries(SIZES)) {
    if (only && only !== s) continue
    const ctx = await b.newContext({ ...o, colorScheme: process.env.DARK ? 'dark' : 'light' })
    const p = await ctx.newPage()
    await p.goto(`${base}/hedgerow/?2d`)
    await p.evaluate((l) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: l - 1 }, (_, i) => [String(i + 1), 3])), seenBefore: { [l]: true }, seen: {}, tips: { all: true, build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true } })), lvl)
    await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=${lvl}`)
    await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
    await p.evaluate(() => document.querySelectorAll('.intro:not([hidden]) .intro-go').forEach((e) => e.click()))
    // (a twist's banner over the field fades in its first seconds)
    await p.waitForTimeout(Number(process.env.WAIT ?? 6000))
    await p.evaluate(() => window.hedgerow.freeze())
    await p.waitForTimeout(300)
    const info = await p.evaluate(() => {
      const r = window.hedgerow.renderer(), g = window.hedgerow.game()
      const cr = document.querySelector('canvas').getBoundingClientRect()
      const lane = new Set()
      for (const pth of [g.level.path, g.level.path2].filter(Boolean))
        for (let i = 1; i < pth.length; i++) {
          let [x, y] = pth[i - 1]; const [bx, by] = pth[i]
          lane.add(`${x},${y}`)
          while (x !== bx || y !== by) { x += Math.sign(bx - x); y += Math.sign(by - y); lane.add(`${x},${y}`) }
        }
      return { canvas: { x: cr.left, y: cr.top }, view: r.view, cols: g.level.cols, rows: g.level.rows, lane: [...lane], fields: window.hedgerow.fields() }
    })
    const png = await p.screenshot({ path: `${out}/${tag}-l${lvl}-${s}.png` })
    const res = await p.evaluate(async ({ b64, info }) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
      const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data
      const k = c.width / innerWidth
      const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
      const { view, canvas, lane, cols, rows, fields } = info
      const L = new Set(lane)
      const fl = {}, sat = [0, 0]
      for (let py = 0; py < c.height; py += 2) for (let px = 0; px < c.width; px += 2) {
        const cx = px / k - canvas.x, cy = py / k - canvas.y
        const col = Math.floor((cx - view.offX) / view.cellSize), row = Math.floor((cy - view.offY) / view.cellSize)
        if (col < 0 || row < 0 || col >= cols || row >= rows || L.has(`${col},${row}`)) continue
        const i = (py * c.width + px) * 4
        const R = d[i] / 255, G = d[i + 1] / 255, B = d[i + 2] / 255
        const mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2
        sat[0] += mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1)); sat[1]++
        const f = fields[row][col]
        if (f < 0) continue
        const Y = 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2])
        ;(fl[f] ??= [0, 0]); fl[f][0] += Y; fl[f][1]++
      }
      const mean = (f) => fl[f][0] / fl[f][1]
      const pairs = new Set()
      for (let r = 0; r < rows; r++) for (let cc = 0; cc < cols; cc++) {
        const a = fields[r][cc]; if (a < 0) continue
        for (const [dc, dr] of [[1, 0], [0, 1]]) { const bb = fields[r + dr]?.[cc + dc]; if (bb !== undefined && bb >= 0 && bb !== a && fl[a] && fl[bb]) pairs.add([Math.min(a, bb), Math.max(a, bb)].join(',')) }
      }
      const diffs = [...pairs].map((pp) => { const [a, bb] = pp.split(',').map(Number); return Math.abs(mean(a) - mean(bb)) / Math.max(mean(a), mean(bb)) })
      return { fields: Object.keys(fl).length, pairs: diffs.length, adj: diffs.reduce((s, v) => s + v, 0) / Math.max(1, diffs.length), sat: sat[0] / sat[1], lum: Object.keys(fl).map((f) => mean(f).toFixed(3)).join(' ') }
    }, { b64: png.toString('base64'), info })
    console.log(`l${lvl} ${s} fields ${res.fields} pairs ${res.pairs} adjacent dLum ${(res.adj * 100).toFixed(1)}% sat ${res.sat.toFixed(3)}  [${res.lum}]`)
    await ctx.close()
  }
await b.close()
