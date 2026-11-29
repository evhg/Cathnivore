// Plan item 762: the briefing's route map at P, D and L. Needs a dist-site preview on :4180. Usage: node scripts/cathode-762-shots.mjs <outdir>
import { chromium } from '@playwright/test'
const out = process.argv[2]
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const sizes = { P: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, D: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: Number(process.env.DSF ?? 1) }, L: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } }
for (const [s, o] of Object.entries(sizes)) {
  const ctx = await browser.newContext(o); const p = await ctx.newPage()
  await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await p.goto('http://localhost:4180/nightshift/?front=loading&shot')
  await p.waitForSelector('#loading.has-map', { timeout: 120000 }).catch(() => console.log('no map', s))
  await p.waitForTimeout(3000)
  await p.screenshot({ path: `${out}/brief-${s}.png` })
  const m = p.locator('#loading .ld-map')
  if (await m.isVisible()) await m.screenshot({ path: `${out}/brief-map-${s}.png` })
  await ctx.close()
}
await browser.close()
