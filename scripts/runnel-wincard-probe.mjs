// Times the Runnel result's share card: from the result strip to the card's <img> being shown (E2E red 2026-12-06).
import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })
p.on('pageerror', (e) => console.log('pageerror', e.message))
await p.goto(`http://localhost:${process.env.PORT ?? 4190}/runnel/?nohelp&shotwin`)
await p.locator('#win-strip').waitFor({ state: 'visible', timeout: 15000 })
const t0 = Date.now()
await p.waitForFunction(() => !document.getElementById('win-card').hidden, null, { timeout: 30000 }).catch(() => console.log('never shown'))
console.log('card shown after', Date.now() - t0, 'ms')
await b.close()
