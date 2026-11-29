// Plan item 768: are the street's people lit from a side? A live street frame (D, and L on the phone tier); for each
// person within 20 m whose figure is 12+ px tall, the mean linear luminance of the torso's left and right halves,
// and their difference as a share of the brighter ((max - min) / max). Also the share under umbrellas.
// Usage: npm run build:site && npx vite preview --outDir dist-site --port 4186 &  then
//   node scripts/cathode-768-measure.mjs <outdir> [tag]   (SIZES=D,L; URL_BASE=http://localhost:4186)
import { chromium } from 'playwright'
const out = process.argv[2] ?? 'e2e/screenshots'
const tag = process.argv[3] ?? 'after'
const sizes = (process.env.SIZES ?? 'D,L').split(',')
const base = process.env.URL_BASE ?? 'http://localhost:4186'
const VP = { D: { width: 1440, height: 900 }, L: { width: 844, height: 390 }, P: { width: 390, height: 844 } }
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const n of sizes) {
  const ctx = await b.newContext({ viewport: VP[n], ...(n !== 'D' ? { isMobile: true, hasTouch: true } : {}) })
  await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full' })))
  const p = await ctx.newPage()
  await p.goto(`${base}/nightshift/?play&class=gunslinger` + (n !== 'D' ? '&quality=phone' : ''))
  await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) > 5, null, { timeout: 240000 })
  await p.waitForTimeout(8000)
  const info = await p.evaluate(() => {
    const c = window.cathode
    const w = c.world
    const cam = w.camera
    const H = innerHeight
    const all = w.street?.snapshot() ?? []
    const out = { frames: c.stats.frames, all: all.length, umbrellas: all.filter((s) => s.umbrella).length, people: [] }
    for (const s of all) {
      const d = Math.hypot(s.x - c.player.pos.x, s.z - c.player.pos.z)
      if (d > 20 || s.mood === 'gone') continue
      const v = cam.position.clone().set(s.x, s.y + 1.1, s.z).project(cam)
      const top = cam.position.clone().set(s.x, s.y + 1.6, s.z).project(cam)
      const foot = cam.position.clone().set(s.x, s.y + 0.4, s.z).project(cam)
      const hh = Math.abs(top.y - foot.y) / 2 * H
      if (v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95) out.people.push({ d: Math.round(d * 10) / 10, x: Math.round((v.x + 1) / 2 * innerWidth), y: Math.round((1 - v.y) / 2 * H), hh: Math.round(hh) })
    }
    return out
  })
  const buf = await p.screenshot({ path: `${out}/${tag}-${n}.png`, timeout: 240000 })
  info.sides = await p.evaluate(async ({ b64, people }) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
    const cv = new OffscreenCanvas(img.width, img.height)
    const g = cv.getContext('2d')
    g.drawImage(img, 0, 0)
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
    const box = (x, y, w, h) => {
      const d = g.getImageData(Math.round(x), Math.round(y), w, h).data
      let s = 0
      for (let i = 0; i < d.length; i += 4) s += 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2])
      return s / (d.length / 4)
    }
    // A torso is about 0.45 m wide; hh is 0.6 m. Each half box: 0.18 m wide, 0.5 m tall, either side of the centre.
    const vals = people.filter((q) => q.hh >= 12).map((q) => {
      const w = Math.max(2, Math.round(q.hh * 0.3)), h = Math.max(2, Math.round(q.hh * 0.8))
      const L = box(q.x - w, q.y - h / 2, w, h), R = box(q.x, q.y - h / 2, w, h)
      return Math.round((Math.max(L, R) - Math.min(L, R)) / Math.max(1e-6, Math.max(L, R)) * 100) / 100
    }).sort((a, b) => a - b)
    return { n: vals.length, mean: Math.round(vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length) * 100) / 100, median: vals[Math.floor(vals.length / 2)] ?? 0, vals }
  }, { b64: buf.toString('base64'), people: info.people })
  delete info.people
  console.log(tag, n, JSON.stringify(info))
  await ctx.close()
}
await b.close()
