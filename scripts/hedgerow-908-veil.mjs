// Plan item 908 line 1 probe: the l27 2D field at P with the sun grade on and off, and a lane pixel's colour at l27 vs l34.
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
await p.goto('http://localhost:4180/hedgerow/?2d')
await p.evaluate(() => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: {}, seenBefore: { 27: true, 34: true }, tips: { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true } })))
for (const lv of [27, 34]) {
  await p.goto(`http://localhost:4180/hedgerow/?sandbox=1&level=${lv}&2d`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 }); await p.waitForTimeout(4000)
  for (const on of [true, false]) {
    await p.evaluate((o) => window.hedgerow2d.grade(o), on); await p.waitForTimeout(400)
    await p.screenshot({ path: `/tmp/claude-0/s908/l${lv}-grade-${on}.png` })
  }
}
await b.close()
