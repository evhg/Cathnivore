// Plan item 767: the class pick's set alone (the pick's UI and Cath hidden, the crate and bottle kept), per class at
// D and P: the frame's mean Rec. 709 luma (sRGB, 0-1) and its standard deviation, and the largest flat patch (a
// 40x40 block whose luma spread is under 0.01, counted only where it is lit above 0.06, so night sky does not count).
//   npm run build:site && npx vite preview --outDir dist-site --port 4186 &
//   PLAYWRIGHT_CHROMIUM_PATH=... node scripts/cathode-767-measure.mjs [outdir]
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'
const base = process.env.CATHODE_URL ?? 'http://localhost:4186/nightshift/'
const out = process.argv[2]
const VP = { P: [390, 844, 'phone'], D: [1440, 900, 'high'] }
const classes = (process.env.CLASSES ?? 'ghost,butcher,gunslinger,wirewitch,fixer').split(',')
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
for (const s of (process.env.VPS ?? 'D,P').split(',')) {
  const [w, h, q] = VP[s]
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: s !== 'D' })
  await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full' })))
  for (const cls of classes) {
    const p = await ctx.newPage()
    await p.goto(`${base}?front=classpick&shot&t=8&quality=${q}&class=${cls}`, { timeout: 180_000 })
    await p.waitForFunction(() => window.cathodeFront?.ready, null, { timeout: 400_000 })
    await p.evaluate(() => {
      for (const el of document.querySelectorAll('.cp, #loading, #front-fallback')) el.style.visibility = 'hidden'
      const sc = window.cathodeFront.scene()
      const cath = sc.world.scene.getObjectByName('front-cath')
      if (cath) cath.visible = false
      sc.setTime(8)
    })
    await p.waitForTimeout(3000)
    const png = await p.screenshot({ timeout: 300_000 })
    if (out) writeFileSync(`${out}/set-${s}-${cls}.png`, png)
    const m = await p.evaluate(async (src) => {
      const img = new Image()
      img.src = src
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const g = c.getContext('2d')
      g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, c.width, c.height).data
      const lin = (v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      const L = new Float32Array(c.width * c.height)
      let sum = 0
      for (let i = 0; i < L.length; i++) {
        const y = 0.2126 * lin(d[i * 4]) + 0.7152 * lin(d[i * 4 + 1]) + 0.0722 * lin(d[i * 4 + 2])
        L[i] = y <= 0.0031308 ? 12.92 * y : 1.055 * y ** (1 / 2.4) - 0.055
        sum += L[i]
      }
      const mean = sum / L.length
      let v = 0
      for (const x of L) v += (x - mean) ** 2
      // The critique's region (plan1129b: D x 0-960, P x 0-390 y 75-500 in CSS px), where the void was read.
      const [rx0, ry0, rx1, ry1] = c.width > 900 ? [0, 0, 960, c.height] : [0, 75, 390, 500]
      let rs = 0, rn = 0
      for (let y = ry0; y < ry1; y++) for (let x = rx0; x < rx1; x++) { rs += L[y * c.width + x]; rn++ }
      const rmean = rs / rn
      let rv = 0
      for (let y = ry0; y < ry1; y++) for (let x = rx0; x < rx1; x++) rv += (L[y * c.width + x] - rmean) ** 2
      let flat = 0
      for (let by = 0; by + 40 <= c.height; by += 20)
        for (let bx = 0; bx + 40 <= c.width; bx += 20) {
          let lo = 1, hi = 0, s2 = 0
          for (let y = by; y < by + 40; y++)
            for (let x = bx; x < bx + 40; x++) {
              const l = L[y * c.width + x]
              lo = Math.min(lo, l)
              hi = Math.max(hi, l)
              s2 += l
            }
          if (hi - lo < 0.01 && s2 / 1600 > 0.06) flat++
        }
      return { mean: +mean.toFixed(3), sd: +Math.sqrt(v / L.length).toFixed(3), flat, rmean: +rmean.toFixed(3), rsd: +Math.sqrt(rv / rn).toFixed(3) }
    }, `data:image/png;base64,${png.toString('base64')}`)
    console.log(s, cls, JSON.stringify(m))
    await p.close()
  }
  await ctx.close()
}
await b.close()
