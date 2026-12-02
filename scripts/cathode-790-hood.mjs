// Plan item 790: prints scene().hairOutsideHood() at the Ghost's class pick over its loop (dist-site preview on PORT, default 4191).
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
const port = process.env.PORT ?? 4191
await p.goto(`http://localhost:${port}/nightshift/?shot`)
await p.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
await p.goto(`http://localhost:${port}/nightshift/?front=classpick&shot&class=ghost&quality=phone`)
await p.waitForFunction(() => window.cathodeFront?.ready === true, null, { timeout: 200000 })
await p.waitForTimeout(2000)
for (const t of [0, 3, 6, 9, 12]) {
  await p.evaluate((t) => window.cathodeFront.scene().setTime?.(t), t)
  await p.waitForTimeout(600)
  console.log(t, JSON.stringify(await p.evaluate(() => window.cathodeFront.scene().hairOutsideHood())))
}
await b.close()
