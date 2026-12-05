// Plan item 858: NIGHT SHIFT's key art: share of pixels with L* > 85 in the 640 print, and a luminance map by thirds.
//   python3-free: decodes the webp through sharp-less Chromium (the browser's own decoder).
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
const file = process.argv[2] ?? 'portfolio/public/work/games-nightshift-640.webp'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage()
const r = await p.evaluate(async (src) => {
  const img = new Image(); img.src = src; await img.decode()
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
  const g = c.getContext('2d'); g.drawImage(img, 0, 0)
  const d = g.getImageData(0, 0, c.width, c.height).data
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
  let hi = 0; const cols = [0, 0, 0], n = c.width * c.height
  for (let i = 0; i < d.length; i += 4) {
    const Y = 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2])
    const L = Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y
    if (L > 85) hi++
    cols[Math.min(2, Math.floor(((i / 4) % c.width) / c.width * 3))] += L
  }
  return { w: c.width, h: c.height, hi: hi / n, thirds: cols.map((s) => Math.round(s / (n / 3))) }
}, `data:image/webp;base64,${readFileSync(file).toString('base64')}`)
console.log(file, JSON.stringify(r), 'L*>85', (r.hi * 100).toFixed(1) + '%')
await b.close()
