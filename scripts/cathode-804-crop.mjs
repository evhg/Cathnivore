import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
const [file, x, y, w, h, out] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: w * 4, height: h * 4 } })
const src = 'data:image/png;base64,' + readFileSync(file).toString('base64')
const r = await p.evaluate(async ({ src, x, y, w, h }) => {
  const img = new Image(); img.src = src; await img.decode()
  const c = document.createElement('canvas'); c.width = w * 4; c.height = h * 4; document.body.style.margin = 0; document.body.append(c)
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, x, y, w, h, 0, 0, w * 4, h * 4)
  const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; const g2 = c2.getContext('2d'); g2.drawImage(img, x, y, w, h, 0, 0, w, h)
  const d = g2.getImageData(0, 0, w, h).data; const L = []
  for (let i = 0; i < d.length; i += 4) { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; L.push(0.2126 * f(d[i]) + 0.7152 * f(d[i + 1]) + 0.0722 * f(d[i + 2])) }
  L.sort((a, b) => a - b); const n = L.length
  const lo = L.slice(0, n / 10 | 0).reduce((a, b) => a + b) / (n / 10 | 0), hi = L.slice(-(n / 3 | 0)).reduce((a, b) => a + b) / (n / 3 | 0)
  return { lo, hi, ratio: (hi + 0.05) / (lo + 0.05) }
}, { src, x: +x, y: +y, w: +w, h: +h })
console.log(JSON.stringify(r))
if (out) await p.screenshot({ path: out })
await b.close()
