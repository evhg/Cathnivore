import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
await p.goto('http://localhost:4180/hedgerow/?2d')
await p.evaluate(() => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: {}, seenBefore: { 27: true, 34: true }, tips: { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true } })))
await p.addInitScript(() => {
  window.__big = new Map()
  const P = CanvasRenderingContext2D.prototype
  for (const m of ['fillRect', 'drawImage']) {
    const o = P[m]
    P[m] = function (...a) {
      if (window.__on && this.canvas.isConnected) {
        const w = m === 'fillRect' ? a[2] : (a.length >= 5 ? a[3] : a[0].width), h = m === 'fillRect' ? a[3] : (a.length >= 5 ? a[4] : a[0].height)
        if (w * h > 60000) { const k = `${m} ${String(this.fillStyle).slice(0, 40)} a=${this.globalAlpha} op=${this.globalCompositeOperation} f=${this.filter} ${Math.round(w)}x${Math.round(h)} ${new Error().stack.split('\n')[2].trim().slice(0, 80)}`; window.__big.set(k, (window.__big.get(k) ?? 0) + 1) }
      }
      return o.apply(this, a)
    }
  }
})
const lv = process.argv[2] ?? 27
await p.goto(`http://localhost:4180/hedgerow/?sandbox=1&level=${lv}&2d`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 }); await p.waitForTimeout(4000)
await p.evaluate(() => { window.__on = true }); await p.waitForTimeout(500)
console.log([...(await p.evaluate(() => [...window.__big.entries()]))].map(([k, v]) => v + ' ' + k).join('\n'))
await b.close()
