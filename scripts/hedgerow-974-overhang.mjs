// Plan item 974: tower art over the road. Fills every plot of a level with towers (kinds in turn), and counts the
// canvas pixels inside lane cells that the towers changed (a frame before against a frame after, both before the
// first round; a control pair without towers gives the idle noise). Shadows are soft: only a change over DIFF counts.
// Usage: npx vite preview --outDir dist-site --port 4180 &  LEVELS=27,34 SIZE=390x844 node scripts/hedgerow-974-overhang.mjs
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const levels = (process.env.LEVELS ?? '27,34').split(',').map(Number)
const [W, H] = (process.env.SIZE ?? '1440x900').split('x').map(Number)
const DIFF = Number(process.env.DIFF ?? 90)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: W, height: H }, ...(W < 600 ? { isMobile: true, hasTouch: true } : {}) })
await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
await p.evaluate(() => { const s = {}; for (let i = 1; i <= 100; i++) s[i] = true; localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: {}, seenBefore: s, tips: { all: true, build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true } })) })
const grab = () => p.evaluate(() => { const cv = document.getElementById('canvas'); return Array.from(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data) })
for (const lv of levels) {
  await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=${lv}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
  await p.waitForTimeout(1500)
  const a0 = await grab(); await p.waitForTimeout(600); const a1 = await grab()
  const kinds = (process.env.KINDS ?? 'beehive,stall,windmill,mast,scarecrow,silo,barn,hedgerow,pond,tent,court,hall,cannon').split(',')
  const placed = await p.evaluate((kinds) => {
    const hg = window.hedgerow, g = hg.game(), out = []
    let i = 0
    for (let r = 0; r < 30; r++) for (let c = 0; c < 30; c++) {
      for (let k = 0; k < kinds.length; k++) {
        const kind = kinds[(i + k) % kinds.length]
        const res = hg.place(g, kind, c, r)
        if (res && (res.ok ?? res)) { out.push([kind, c, r]); i++; break }
      }
    }
    return out
  }, kinds)
  await p.waitForTimeout(1200)
  const b1 = await grab()
  const info = await p.evaluate(() => {
    const hg = window.hedgerow, g = hg.game(), lvl = g.level
    const cv = document.getElementById('canvas'), cr = cv.getBoundingClientRect(), k = cv.width / cr.width
    const lane = new Set()
    for (const path of [lvl.path, lvl.path2].filter(Boolean)) for (let i = 1; i < path.length; i++) {
      const [a, c] = [path[i - 1], path[i]]
      const steps = Math.max(Math.abs(c[0] - a[0]), Math.abs(c[1] - a[1]))
      for (let t = 0; t <= steps; t++) lane.add(`${a[0] + Math.sign(c[0] - a[0]) * t},${a[1] + Math.sign(c[1] - a[1]) * t}`)
    }
    const c0 = hg.cellCenter(0, 0), c1 = hg.cellCenter(1, 0), cell = Math.abs(c1.x - c0.x)
    const cells = []
    for (const key of lane) { const [c, r] = key.split(',').map(Number); const q = hg.cellCenter(c, r); if (q) cells.push({ key, x: Math.round((q.x - cell / 2 - cr.left) * k), y: Math.round((q.y - cell / 2 - cr.top) * k), s: Math.round(cell * k) }) }
    return { cells, w: cv.width, h: cv.height, cell, k }
  })
  const count = (A, B) => {
    let n = 0; const per = {}
    for (const c of info.cells) for (let y = c.y; y < c.y + c.s; y++) for (let x = c.x; x < c.x + c.s; x++) {
      if (x < 0 || y < 0 || x >= info.w || y >= info.h) continue
      const i = (y * info.w + x) * 4
      if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > DIFF) { n++; per[c.key] = (per[c.key] ?? 0) + 1 }
    }
    return { n, per }
  }
  const noise = count(a0, a1), hit = count(a1, b1)
  const top = Object.entries(hit.per).sort((x, y) => y[1] - x[1]).slice(0, 8)
  console.log(`l${lv} ${W}x${H}: ${placed.length} towers; road px changed ${hit.n} (noise ${noise.n}); cell ${info.cell.toFixed(1)} css px; worst cells ${JSON.stringify(top)}`)
  if (process.env.OUT) {
    await p.screenshot({ path: `${process.env.OUT}/oh974-l${lv}-${W}.png` })
    // the changed road pixels in red over the after frame
    await p.evaluate(({ A, B, cells, w, h, DIFF }) => {
      const cv = document.getElementById('canvas'), r = cv.getBoundingClientRect(), o = document.createElement('canvas')
      o.width = w; o.height = h; Object.assign(o.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', zIndex: 99999, pointerEvents: 'none' })
      document.body.appendChild(o)
      const ctx = o.getContext('2d'), im = ctx.createImageData(w, h)
      for (const c of cells) for (let y = c.y; y < c.y + c.s; y++) for (let x = c.x; x < c.x + c.s; x++) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue
        const i = (y * w + x) * 4
        if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > DIFF) { im.data[i] = 255; im.data[i + 3] = 255 }
      }
      ctx.putImageData(im, 0, 0)
    }, { A: a1, B: b1, cells: info.cells, w: info.w, h: info.h, DIFF })
    await p.screenshot({ path: `${process.env.OUT}/oh974-l${lv}-${W}-diff.png` })
  }
}
await b.close()
