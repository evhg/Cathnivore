// Plan item 867 line 5 probe: l27 2D at D (and P): the depots' boxes and the 2D field canvas, and fit()'s bounds.
import { chromium } from '@playwright/test'
const base = process.env.SITE ?? 'http://localhost:4186'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [n, w, h] of [['D', 1440, 900], ['P', 390, 844], ['D2', 1280, 800]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.goto(`${base}/hedgerow/?2d`)
  await p.evaluate(() => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i + 1, 3])), seenBefore: { 27: true } })))
  await p.goto(`${base}/hedgerow/?sandbox=1&level=${process.env.LEVEL ?? 27}&2d`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
  await p.waitForTimeout(2500)
  const r = await p.evaluate(() => {
    const box = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] }
    const cv = document.querySelector('canvas')
    return { canvas: cv && box(cv), depots: [...document.querySelectorAll('.depot')].map((d) => [d.className.baseVal ?? d.className, box(d)]), fit: window.hedgerow.fit?.() }
  })
  console.log(n, JSON.stringify(r))
  await p.screenshot({ path: `${process.env.OUT ?? '.'}/depot-${n}-${process.env.TAG ?? 'x'}.png` })
  await p.close()
}
await b.close()
