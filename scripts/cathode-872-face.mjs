// Plan item 872: Cath's face light on the live title (?shot, t=1, high quality): the median L* of her two cheeks
// (facePoints().cheeks: [lit (key side), shade]), their difference, each eye's darkest tenth against its cheek (the
// 3:1 spec's ratio), and a 4x crop of the face box. Needs a dist-site preview (PORT, default 4186).
//   PLAYWRIGHT_CHROMIUM_PATH=... node scripts/cathode-872-face.mjs [WxH] [out.png] [t]
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'
const [W, H] = (process.argv[2] ?? '1440x900').split('x').map(Number)
const out = process.argv[3] ?? 'e2e/screenshots/ns872/face.png'
const t = process.argv[4] ?? '1'
const port = process.env.PORT ?? '4186'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const phone = W < 600
const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: phone ? 2 : 1 })
await p.goto(`http://localhost:${port}/nightshift/?shot`)
const q = phone ? 'phone' : 'high'
await p.evaluate((q) => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: q })), q)
await p.goto(`http://localhost:${port}/nightshift/?front=${process.env.FRONT ?? 'title'}&shot&t=${t}&quality=${q}${process.env.EXTRA ?? ''}`)
await p.waitForFunction(() => window.cathodeFront?.ready === true, null, { timeout: 150_000 })
await p.waitForFunction(() => window.cathodeFront.scene().stats.frames > 1 && document.getElementById('front-fallback')?.classList.contains('is-off'), null, { timeout: 150_000 })
await p.evaluate(() => { const f = document.getElementById('front-fallback'); if (f) f.style.display = 'none' })
await p.waitForTimeout(2500)
const pts = await p.evaluate(() => { const s = window.cathodeFront.scene(); return { ...s.facePoints(), box: s.faceBox() } })
const buf = await p.screenshot()
const dpr = phone ? 2 : 1
const r = await p.evaluate(async ({ b64, pts, dpr }) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
  const g = c.getContext('2d'); g.drawImage(img, 0, 0)
  const lin = (u) => (u /= 255) <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4
  const Ls = (Y) => 116 * (Y > 0.008856 ? Math.cbrt(Y) : 7.787 * Y + 16 / 116) - 16
  const win = (pt, r) => {
    const d = g.getImageData(Math.round(pt.x * dpr - r), Math.round(pt.y * dpr - r), 2 * r + 1, 2 * r + 1).data
    const v = []
    for (let i = 0; i < d.length; i += 4) v.push(0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]))
    v.sort((a, b) => a - b)
    return { p10: v[Math.floor(v.length * 0.1)], med: v[Math.floor(v.length / 2)] }
  }
  const cheeks = pts.cheeks.map((ch) => +Ls(win(ch, 3 * dpr).med).toFixed(1))
  const eyes = pts.eyes.map((e, i) => +(win(pts.cheeks[i], 3 * dpr).med / win(e, 3 * dpr).p10).toFixed(2))
  const bx = pts.box, pad = 12
  const x0 = (bx.left - pad) * dpr, y0 = (bx.top - pad) * dpr, w = (bx.right - bx.left + 2 * pad) * dpr, h = (bx.bottom - bx.top + 2 * pad) * dpr
  const z = document.createElement('canvas'); const k = Math.max(1, Math.round(480 / w)); z.width = w * k; z.height = h * k
  const zg = z.getContext('2d'); zg.imageSmoothingEnabled = false; zg.drawImage(c, x0, y0, w, h, 0, 0, w * k, h * k)
  return { cheeks, diff: +Math.abs(cheeks[0] - cheeks[1]).toFixed(1), eyes, box: bx, png: z.toDataURL('image/png').split(',')[1] }
}, { b64: buf.toString('base64'), pts, dpr })
writeFileSync(out, Buffer.from(r.png, 'base64')); delete r.png
writeFileSync(out.replace(/\.png$/, '-full.png'), buf)
console.log(JSON.stringify({ size: `${W}x${H}`, ...r, pts }))
await b.close()
