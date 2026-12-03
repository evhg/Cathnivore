// Plan item 820: fields that thirst and drink. Shots P/D fresh, nearly solved and solved (light and dark), plus a
// probe: the mean L* of dry vs watered field crops, and the contrast of a damp channel's bed against a dead one.
// Usage: preview dist-site on :4180; OUT=<dir> TAG=before node scripts/runnel-820-shots.mjs
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const base = process.env.BASE ?? 'http://localhost:4180'
const out = process.env.OUT ?? 'e2e/screenshots/r820'
const tag = process.env.TAG ?? 'now'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const sizes = { D: { viewport: { width: 1440, height: 900 } }, P: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } }
// The crops' own pixels: a shot with the crops and one with them hidden; the pixels that differ are the crop's. Mean L*
// over them, dry fields and watered fields apart. Beds: mean luminance inside each tile's middle (damp vs dead).
async function shot64(p) { return (await p.screenshot()).toString('base64') }
async function cropL(p, sel) {
  const a = await shot64(p)
  await p.addStyleTag({ content: `${sel} { visibility: hidden !important; transition: none !important }` })
  await p.waitForTimeout(100)
  const b = await shot64(p)
  await p.evaluate(() => document.head.lastElementChild.remove())
  const boxes = await p.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom] }), sel)
  return p.evaluate(async ([a, b, boxes]) => {
    const load = async (x) => { const img = new Image(); img.src = 'data:image/png;base64,' + x; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, c.width, c.height).data }
    const A = await load(a), B = await load(b)
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
    let L = 0, n = 0
    const W = Math.round(innerWidth * (window.devicePixelRatio || 1)), k = W / innerWidth
    const inBox = (i) => { const x = (i / 4) % W / k, y = Math.floor(i / 4 / W) / k; return boxes.some(([l, t, r, bt]) => x >= l && x <= r && y >= t && y <= bt) }
    for (let i = 0; i < A.length; i += 4) {
      if (!inBox(i)) continue
      if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) < 24) continue
      const Y = 0.2126 * lin(A[i]) + 0.7152 * lin(A[i + 1]) + 0.0722 * lin(A[i + 2])
      L += Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y; n++
    }
    return n ? { L: L / n, n } : null
  }, [a, b, boxes])
}
async function bedY(p, sel) {
  const png = await shot64(p)
  return p.evaluate(async ([b64, sel]) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
    const g = c.getContext('2d'); g.drawImage(img, 0, 0)
    const k = img.width / innerWidth
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
    const ys = [...document.querySelectorAll(sel)].map((el) => {
      // the bed: the channel's path middle, sampled along the drawn channel stroke
      // the middle of the first bed line (a straight line's box centre lies on it): a 3x3 css-px patch
      const r = (el.querySelector('.groove-bed') ?? el).getBoundingClientRect()
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2
      const d = g.getImageData(Math.round((cx - 1) * k), Math.round((cy - 1) * k), Math.max(1, Math.round(3 * k)), Math.max(1, Math.round(3 * k))).data
      let Y = 0, n = 0
      for (let i = 0; i < d.length; i += 4) { Y += 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]); n++ }
      return Y / n
    })
    return ys.length ? { Y: ys.reduce((a, b) => a + b, 0) / ys.length, n: ys.length } : null
  }, [png, sel])
}
async function probe(p) {
  const dry = await cropL(p, '.cell.field:not(.wet) .field-plot .crop')
  const wet = await cropL(p, '.cell.field.wet .field-plot .crop')
  const damp = await bedY(p, '.cell.channel[data-damp]:not(.wet)')
  const dead = await bedY(p, '.cell.channel:not(.wet):not([data-damp])')
  const ratio = damp && dead ? (Math.max(damp.Y, dead.Y) + 0.05) / (Math.min(damp.Y, dead.Y) + 0.05) : null
  return { dry, wet, dL: dry && wet ? Math.abs(wet.L - dry.L) : null, damp, dead, dampRatio: ratio }
}
const results = {}
for (const [s, opts] of Object.entries(sizes)) {
  for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ ...opts, colorScheme: scheme, reducedMotion: 'reduce' })
    const p = await ctx.newPage()
    await p.goto(`${base}/runnel/`)
    await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, climbDone: true, seenHelp: true })))
    await p.goto(`${base}/runnel/?nohelp`); await p.waitForTimeout(1500)
    await p.screenshot({ path: `${out}/${tag}-${s}-${scheme}-fresh.png` })
    results[`${s}-${scheme}-fresh`] = await probe(p)
    await p.goto(`${base}/runnel/?nohelp&shotsolve`); await p.waitForTimeout(1500)
    await p.screenshot({ path: `${out}/${tag}-${s}-${scheme}-near.png` })
    results[`${s}-${scheme}-near`] = await probe(p)
    await p.goto(`${base}/runnel/?nohelp&shotwin`); await p.waitForTimeout(2500)
    await p.screenshot({ path: `${out}/${tag}-${s}-${scheme}-solved.png` })
    await ctx.close()
  }
}
const f = (v) => (v == null ? '-' : typeof v === 'number' ? v.toFixed(2) : v.L.toFixed(1) + '/' + v.n)
for (const [k, r] of Object.entries(results)) console.log(k.padEnd(18), 'dry', f(r.dry), 'wet', f(r.wet), 'dL', f(r.dL), 'damp', r.damp?.n ?? '-', 'dead', r.dead?.n ?? '-', 'ratio', f(r.dampRatio))
await browser.close()
