// Plan item 319 slice 108: shoots the D title with parts of her hair hidden (`?hairdiag=`, a temporary build hook),
// to find which mesh draws the 'ropes'. Usage: node scripts/cathode-319-hairdiag.mjs <base-url> <out-dir> <mode,...>
import { chromium } from '@playwright/test'
const [base = 'http://localhost:4191', out = '.', modes = 'none'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined })
const vp = process.env.P ? { width: 390, height: 844 } : { width: 1440, height: 900 }
const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: process.env.P ? 3 : 1 })
const p = await ctx.newPage()
await p.goto(`${base}/nightshift/?shot`)
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'high' })) })
for (const m of modes.split(',')) {
  await p.goto(`${base}/nightshift/?shot&t=8&hairdiag=${m}`)
  await p.waitForFunction(() => window.cathodeFront?.ready === true && !!window.cathodeFront.scene(), null, { timeout: 400_000 })
  await p.evaluate(() => window.cathodeFront.scene().setTime?.(8))
  await p.waitForTimeout(8000)
  const f = await p.evaluate(() => window.cathodeFront.scene().faceBox())
  const fw = f.right - f.left
  const clip = { x: Math.max(0, f.left - fw * 1.3), y: Math.max(0, f.top - fw * 0.3), width: fw * 3.6, height: fw * 4 }
  await p.screenshot({ path: `${out}/diag-${m}.png`, clip })
  console.log(m, 'done')
}
await b.close()
