// Plan item 1009: NIGHT SHIFT's street held sideways on a phone (844x390 at 2x, touch), after an input, as plan-shots'
// ns-street-P; logs the view camera's film offset. node scripts/cathode-1009-street.mjs <base> <out.png> [WxH]
import { chromium } from '@playwright/test'
const [base, out, size] = [process.argv[2], process.argv[3], process.argv[4] ?? '844x390']
const [w, h] = size.split('x').map(Number)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
const p = await ctx.newPage()
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
await p.goto(`${base}/nightshift/?play&class=ghost`)
await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3 && !!document.getElementById('loading')?.hidden, null, { timeout: 400000 })
await p.evaluate(() => { window.cathode.input.forced = { reload: true } })
await p.waitForTimeout(4000)
await p.screenshot({ path: out, timeout: 150000 })
await b.close()
