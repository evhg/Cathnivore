// Plan item 836: the key-art prints' sharpness (Laplacian variance of luma at 960 px) and mean luminance (640 px).
//   node scripts/nightshift-836-measure.mjs [dir]   (default portfolio/public/work)
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
const dir = process.argv[2] ?? 'portfolio/public/work'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage()
const out = {}
for (const g of ['cathnivore', 'runnel', 'hedgerow', 'nightshift']) {
  const src = (w) => `data:image/webp;base64,${readFileSync(`${dir}/games-${g}-${w}.webp`).toString('base64')}`
  out[g] = await p.evaluate(async ([a, c6]) => {
    const load = async (s) => { const i = new Image(); i.src = s; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return { w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data } }
    const { w, h, d } = await load(a)
    const L = new Float32Array(w * h)
    for (let i = 0; i < w * h; i++) L[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]
    let s = 0, s2 = 0, n = 0
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; const v = 4 * L[i] - L[i - 1] - L[i + 1] - L[i - w] - L[i + w]; s += v; s2 += v * v; n++ }
    const lap = s2 / n - (s / n) ** 2
    const m = await load(c6)
    let sum = 0
    for (let i = 0; i < m.d.length; i += 4) sum += 0.299 * m.d[i] + 0.587 * m.d[i + 1] + 0.114 * m.d[i + 2]
    return { lap: Math.round(lap), mean: Math.round(sum / (m.d.length / 4)) }
  }, [src(960), src(640)])
}
const others = ['cathnivore', 'runnel', 'hedgerow'].map((g) => out[g].lap).sort((a, b) => a - b)
const meanO = ['cathnivore', 'runnel', 'hedgerow'].reduce((a, g) => a + out[g].mean, 0) / 3
console.log(JSON.stringify(out), 'lap ratio vs median', (out.nightshift.lap / others[1]).toFixed(2), 'lum ratio', (out.nightshift.mean / meanO).toFixed(2))
await b.close()
