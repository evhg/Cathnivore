// Plan item 894 line 3 probe: Hedgerow 2D level 27 at P and D, the field's mean saturation and lightness (canvas
// pixels, its middle 60%) with the sun grade on and off. PORT=4175, OUT=dir.
import { chromium } from 'playwright'
const port = process.env.PORT ?? '4175', out = process.env.OUT ?? '.'
const b = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const [n, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]]) {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: 1 })
  const stars = Object.fromEntries(Array.from({ length: 26 }, (_, i) => [String(i + 1), 3]))
  await p.goto(`http://localhost:${port}/hedgerow/?sandbox=1&2d`)
  await p.evaluate((s) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { 27: true }, seen: {}, tips: { all: true } })), stars)
  await p.goto(`http://localhost:${port}/hedgerow/?sandbox=1&2d&level=27`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
  await p.waitForTimeout(2500)
  for (const on of [true, false]) {
    await p.evaluate((o) => window.hedgerow2d.grade(o), on)
    await p.waitForTimeout(600)
    const m = await p.evaluate(() => {
      const c = document.querySelector('#canvas'), ctx = c.getContext('2d')
      const W = c.width, H = c.height, d = ctx.getImageData(Math.round(W * 0.2), Math.round(H * 0.2), Math.round(W * 0.6), Math.round(H * 0.6)).data
      let S = 0, L = 0, R = 0, G = 0, B = 0, k = 0
      for (let i = 0; i < d.length; i += 16) {
        const r = d[i] / 255, g = d[i + 1] / 255, bl = d[i + 2] / 255, mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), l = (mx + mn) / 2
        S += mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1)); L += l; R += r; G += g; B += bl; k++
      }
      return { W, H, sat: +(S / k).toFixed(3), light: +(L / k).toFixed(3), rgb: [R, G, B].map((v) => Math.round((v / k) * 255)) }
    })
    console.log(n, on ? 'grade' : 'none', JSON.stringify(m))
    await p.screenshot({ path: `${out}/g-${n}-${on ? 'on' : 'off'}.png` })
  }
  await p.close()
}
await b.close()
