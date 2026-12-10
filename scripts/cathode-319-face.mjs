// Plan item 319: shoots Cath's face up close on the title (live frame, t=8) and the class pick, at P (390x844) and D (1440x900),
// and saves a 3x crop around the face box. Usage: node scripts/cathode-319-face.mjs <base-url> <out-dir> <tag>
import { chromium } from '@playwright/test'
const [base = 'http://localhost:4191', out = '.', tag = 'f'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined })
const sizes = { P: { width: 390, height: 844 }, D: { width: 1440, height: 900 } }
const views = (process.env.VIEWS || 'title,pick').split(',')
for (const [sz, vp] of Object.entries(sizes)) {
  if (process.env.SIZES && !process.env.SIZES.includes(sz)) continue
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: sz === 'P' ? 3 : 1 })
  const p = await ctx.newPage()
  await p.goto(`${base}/nightshift/?shot`)
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'high' })) })
  for (const v of views) {
    const url = v === 'pick' ? `${base}/nightshift/?front=classpick&shot&t=8&class=${process.env.CLASS || 'ghost'}` : `${base}/nightshift/?shot&t=8`
    await p.goto(url)
    await p.waitForFunction(() => window.cathodeFront?.ready === true && !!window.cathodeFront.scene(), null, { timeout: 400_000 })
    if (v === 'title') await p.evaluate(() => window.cathodeFront.scene().setTime?.(8))
    await p.waitForTimeout(Number(process.env.WAIT || 8000))
    const f = await p.evaluate(() => window.cathodeFront.scene().faceBox())
    const fw = f.right - f.left, fh = f.bottom - f.top
    console.log(v, sz, 'face', Math.round(fw), 'x', Math.round(fh), 'at', Math.round(f.left), Math.round(f.top), 'frames', await p.evaluate(() => window.cathodeFront.scene().stats.frames))
    await p.screenshot({ path: `${out}/${tag}-${v}-${sz}.png` })
    const pad = Math.max(fw, fh) * 0.35
    const clip = { x: Math.max(0, f.left - pad), y: Math.max(0, f.top - pad), width: fw + 2 * pad, height: fh + 2 * pad }
    await p.screenshot({ path: `${out}/${tag}-${v}-${sz}-face.png`, clip })
  }
  await ctx.close()
}
await b.close()
