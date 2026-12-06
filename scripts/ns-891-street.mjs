// Plan item 891: the market street as it plays (plan-shots ns-street), P at 2x and D, after one reload input.
// Usage: preview dist-site on :4180, then node scripts/ns-891-street.mjs <outdir> [port]
import { chromium } from '@playwright/test'
const out = process.argv[2]; const base = 'http://localhost:' + (process.argv[3] ?? '4180')
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist'] })
const SIZES = { P: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, D: { viewport: { width: 1440, height: 900 } } }
for (const [s,o] of Object.entries(SIZES)) {
  const ctx = await browser.newContext(o); const p = await ctx.newPage()
  await p.addInitScript(() => { try { localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full' })) } catch {} })
  await p.goto(`${base}/nightshift/?play&class=ghost&rs=0.5`)
  await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3, null, { timeout: 400000 })
  await p.evaluate(() => { window.cathode.input.forced = { reload: true } })
  await p.waitForTimeout(4000); await p.screenshot({ path: `${out}/ns-street-${s}.png` })
  await ctx.close()
}
await browser.close()
