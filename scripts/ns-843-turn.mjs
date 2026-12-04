// Item 843: the upright pick's drum at several turns (?drumturn=), cropped round the propped gun; argv: out dir, turns.
import { chromium } from '@playwright/test'
const out = process.argv[2]
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
for (const t of (process.argv[3] ?? '0,0.7').split(',')) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
  await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  const p = await ctx.newPage()
  await p.goto(`http://localhost:4186/nightshift/?play&drumturn=${t}`)
  await p.waitForFunction(() => document.querySelector('canvas')?.dataset.class, null, { timeout: 90000 }).catch(() => {})
  await p.waitForTimeout(15000)
  await p.screenshot({ path: `${out}/turn-${t}.png`, clip: { x: 200, y: 250, width: 190, height: 260 } })
  await ctx.close()
}
await b.close()
