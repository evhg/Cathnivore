// Plan item 834: the 2D field's towers against its ground, at P and D on levels 27 and 34 with eight towers placed as
// plan-shots does: each tower sprite's drawn box (CSS px), the smallest scenery prop's limit, and the mean CIELAB
// chroma of the tower boxes against the field's non-lane, non-tower ground.
// BASE=http://localhost:4180 OUT=dir node scripts/hedgerow-834-measure.mjs <tag>
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const tag = process.argv[2] ?? 'm'
const base = process.env.BASE ?? 'http://localhost:4180'
const out = process.env.OUT ?? 'e2e/screenshots/h834'
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const SIZES = { D: { viewport: { width: 1440, height: 900 } }, P: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } }
for (const lvl of (process.env.LEVELS ?? '27,34').split(',').map(Number))
  for (const [s, o] of Object.entries(SIZES)) {
    const ctx = await b.newContext(o)
    const p = await ctx.newPage()
    await p.goto(`${base}/hedgerow/?2d`)
    await p.evaluate((l) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: l - 1 }, (_, i) => [String(i + 1), 3])), seenBefore: { [l]: true }, seen: {}, tips: { all: true, build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true } })), lvl)
    await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=${lvl}`)
    await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
    await p.waitForTimeout(1000)
    await p.evaluate(() => {
      const hg = window.hedgerow, g = hg.game()
      const path = g.level.path
      const near = (c, r) => Math.min(...path.map(([pc, pr]) => Math.hypot(pc - c, pr - r)))
      const spots = []
      for (let r = 0; r < g.level.rows; r++) for (let c = 0; c < g.level.cols; c++) spots.push([near(c, r), c, r])
      const cover = (c, r) => path.filter(([pc, pr]) => Math.hypot(pc - c, pr - r) <= 2.2).length
      spots.sort((a, b) => (a[0] > 1) - (b[0] > 1) || cover(b[1], b[2]) - cover(a[1], a[2]) || a[0] - b[0])
      let n = 0
      for (const [, c, r] of spots) { if (n >= 8) break; if (hg.place(g, g.level.towers[n % g.level.towers.length], c, r).ok) n++ }
    })
    await p.evaluate(() => document.querySelectorAll('.intro:not([hidden]) .intro-go').forEach((e) => e.click()))
    await p.waitForTimeout(1200)
    const info = await p.evaluate(() => {
      const r = window.hedgerow.renderer()
      const g = window.hedgerow.game()
      const cv = document.querySelector('canvas')
      const cr = cv.getBoundingClientRect()
      const lane = new Set()
      for (const pth of [g.level.path, g.level.path2].filter(Boolean))
        for (let i = 1; i < pth.length; i++) {
          let [x, y] = pth[i - 1]; const [bx, by] = pth[i]
          lane.add(`${x},${y}`)
          while (x !== bx || y !== by) { x += Math.sign(bx - x); y += Math.sign(by - y); lane.add(`${x},${y}`) }
        }
      return { canvas: { x: cr.left, y: cr.top }, view: r.view, cols: g.level.cols, rows: g.level.rows, lane: [...lane], towers: r.towerRects(), kinds: g.towers.map((t) => t.kind), props: r.propRects?.() ?? null }
    })
    await p.evaluate(() => window.hedgerow.freeze())
    await p.waitForTimeout(300)
    const png = await p.screenshot({ path: `${out}/${tag}-l${lvl}-${s}.png` })
    // the same frame without the towers: a tower box's pixels that change are the sprite's
    const bare = await p.evaluate(async () => { const g = window.hedgerow.game(); window.__t = g.towers; g.towers = []; await new Promise((r) => setTimeout(r, 400)) })
    const png2 = await p.screenshot()
    await p.evaluate(() => { window.hedgerow.game().towers = window.__t })
    void bare
    const res = await p.evaluate(async ({ b64, b64b, info }) => {
      const load = async (src) => { const img = new Image(); img.src = 'data:image/png;base64,' + src; await img.decode()
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
        const x = c.getContext('2d'); x.drawImage(img, 0, 0); return { c, d: x.getImageData(0, 0, c.width, c.height).data } }
      const { c, d } = await load(b64)
      const d2 = (await load(b64b)).d
      const k = c.width / innerWidth
      const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
      const chroma = (i) => {
        const R = lin(d[i]), G = lin(d[i + 1]), B = lin(d[i + 2])
        const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883
        const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
        const a = 500 * (f(X) - f(Y)), bb = 200 * (f(Y) - f(Z))
        return Math.hypot(a, bb)
      }
      const { view, canvas, towers, lane, cols, rows } = info
      const inT = (px, py) => towers.some((t) => px >= t.x && px < t.x + t.w && py >= t.y && py < t.y + t.h)
      let ts = 0, tn = 0, gs = 0, gn = 0
      for (let py = 0; py < c.height; py += 2) for (let px = 0; px < c.width; px += 2) {
        const cx = px / k - canvas.x, cy = py / k - canvas.y
        const col = Math.floor((cx - view.offX) / view.cellSize), row = Math.floor((cy - view.offY) / view.cellSize)
        if (col < 0 || row < 0 || col >= cols || row >= rows) continue
        const i = (py * c.width + px) * 4
        if (!inT(cx, cy)) { const kk = `${col},${row}`; (window.__cells ??= {})[kk] ??= [0, 0]; window.__cells[kk][0] += chroma(i); window.__cells[kk][1]++ }
        if (inT(cx, cy)) { if (Math.abs(d[i] - d2[i]) + Math.abs(d[i + 1] - d2[i + 1]) + Math.abs(d[i + 2] - d2[i + 2]) > 40) { ts += chroma(i); tn++ } } else if (!lane.includes(`${col},${row}`)) { gs += chroma(i); gn++ }
      }
      const grid = []
      if (window.__cells) for (let r = 0; r < rows; r++) { let line = ''; for (let cc = 0; cc < cols; cc++) { const v = window.__cells[`${cc},${r}`]; line += (v ? String(Math.round(v[0] / v[1])) : '--').padStart(3) + (lane.includes(`${cc},${r}`) ? 'L' : ' ') } grid.push(line) }
      return { tower: ts / tn, ground: gs / gn, grid }
    }, { b64: png.toString('base64'), b64b: png2.toString('base64'), info })
    const sizes = info.towers.map((t, i) => `${info.kinds[i]}:${Math.round(t.w)}x${Math.round(t.h)}`)
    const minSide = Math.min(...info.towers.map((t) => Math.max(t.w, t.h)))
    console.log(`l${lvl} ${s} cell ${info.view.cellSize.toFixed(1)} towerMaxSideMin ${minSide.toFixed(1)} chroma tower ${res.tower.toFixed(1)} ground ${res.ground.toFixed(1)} ratio ${(res.tower / res.ground).toFixed(2)}`)
    console.log('   ', sizes.join(' '))
    if (res.grid.length) console.log(res.grid.join('\n'))
    await ctx.close()
  }
await b.close()
