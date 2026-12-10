// Plan item 968: how the 3D convoy lane reads against the plots beside it. For each level and size, the median
// relative luminance of the lane cells' middles over that of the empty plots one cell off the lane (fixed boxes
// round each projected cell centre), and a shot. Usage: SITE_URL=http://localhost:4175 node scripts/hedgerow-968-road.mjs <outdir> [level...]
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const base = process.env.SITE_URL ?? 'http://localhost:4175'
const out = process.argv[2] ?? 'e2e/screenshots/h968'
const levels = process.argv.slice(3).map(Number)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const level of levels.length ? levels : [27]) {
  for (const [name, vp, phone] of [['P', { width: 390, height: 844 }, true], ['D', { width: 1440, height: 900 }, false]]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone })
    const page = await ctx.newPage()
    await page.goto(`${base}/hedgerow/?sandbox=1`)
    await page.evaluate((l) => {
      const stars = {}
      for (let i = 1; i <= 37; i++) stars[String(i)] = 3
      localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { [String(l)]: true }, seen: {}, tips: { all: true } }))
    }, level)
    await page.goto(`${base}/hedgerow/?sandbox=1&level=${level}`)
    await page.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90_000 })
    await page.waitForFunction(() => window.hedgerow.camSettled?.() ?? true, null, { timeout: 90_000 })
    await page.addStyleTag({ content: '#intro { display: none !important; }' })
    await page.evaluate(() => window.hedgerow.noCloudShadows3d?.())
    await page.waitForTimeout(2500)
    const cells = await page.evaluate(() => {
      const h = window.hedgerow
      const g = h.game()
      const L = g.level
      // every lane cell: `path` lists the corners only
      const lane = []
      for (const way of [L.path, L.path2 ?? []])
        for (let i = 1; i < way.length; i++) {
          let [c, r] = way[i - 1]
          const [bc, br] = way[i]
          lane.push([c, r])
          while (c !== bc || r !== br) {
            c += Math.sign(bc - c)
            r += Math.sign(br - r)
            lane.push([c, r])
          }
        }
      const key = (c, r) => `${c},${r}`
      const on = new Set(lane.map(([c, r]) => key(c, r)))
      const cv = document.getElementById('canvas').getBoundingClientRect()
      const pt = (c, r) => {
        const p = h.cellCenter(c, r)
        return p && p.x > cv.left + 8 && p.x < cv.right - 8 && p.y > cv.top + 8 && p.y < cv.bottom - 8 ? { x: p.x, y: p.y } : null
      }
      const road = lane.map(([c, r]) => pt(c, r)).filter(Boolean)
      const plots = []
      for (let r = 0; r < L.rows; r++)
        for (let c = 0; c < L.cols; c++) {
          if (on.has(key(c, r))) continue
          if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => on.has(key(c + dc, r + dr)))) continue
          if (g.towers.some((t) => t.col === c && t.row === r)) continue
          const p = pt(c, r)
          if (p) plots.push(p)
        }
      const a = h.cellCenter(0, 0), b = h.cellCenter(1, 0)
      const cell = a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 30
      return { road, plots, cell }
    })
    const measure = (png) => page.evaluate(async ({ b64, cells }) => {
      const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
      const cv = new OffscreenCanvas(img.width, img.height)
      const x = cv.getContext('2d')
      x.drawImage(img, 0, 0)
      const d = x.getImageData(0, 0, img.width, img.height).data
      const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      const s = Math.max(2, Math.round(cells.cell * 0.18))
      const med = (pts) => {
        const vals = []
        for (const p of pts) {
          let sum = 0, n = 0
          for (let yy = Math.round(p.y) - s; yy <= Math.round(p.y) + s; yy++)
            for (let xx = Math.round(p.x) - s; xx <= Math.round(p.x) + s; xx++) {
              const o = (yy * img.width + xx) * 4
              sum += 0.2126 * lin(d[o] / 255) + 0.7152 * lin(d[o + 1] / 255) + 0.0722 * lin(d[o + 2] / 255)
              n++
            }
          vals.push(sum / n)
        }
        vals.sort((a, b) => a - b)
        return vals[Math.floor(vals.length / 2)] ?? null
      }
      return { road: med(cells.road), plots: med(cells.plots), nRoad: cells.road.length, nPlots: cells.plots.length }
    }, { b64: png.toString('base64'), cells })
    const res = await measure(await page.screenshot({ path: `${out}/l${level}-${name}.png` }))
    // The bloom's haze: the plots' median with the bloom pass off (the pale road once bloomed over the phone's frame).
    await page.evaluate(() => { window.hedgerow3d.bloom.enabled = false })
    await page.waitForTimeout(1500)
    const flat = await measure(await page.screenshot())
    console.log(`l${level} ${name}: road ${res.road?.toFixed(3)} (${res.nRoad}) plots ${res.plots?.toFixed(3)} (${res.nPlots}) ratio ${(res.road / res.plots).toFixed(2)} haze ${(res.plots / flat.plots).toFixed(2)}`)
    await ctx.close()
  }
}
await browser.close()
