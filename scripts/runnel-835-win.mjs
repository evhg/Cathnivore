// Plan item 835: the phone's solved board (?shotwin) under the new layout.
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const c = await b.newContext({ viewport: process.env.D ? { width: 1440, height: 900 } : { width: 390, height: 844 }, isMobile: !process.env.D, hasTouch: !process.env.D, deviceScaleFactor: 1 })
const p = await c.newPage()
await p.clock.setFixedTime(new Date('2026-11-17T10:00:00Z'))
await p.goto(`http://localhost:${process.env.PORT ?? 4180}/runnel/`)
await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, climbDone: true, seenHelp: true })))
await p.goto(`http://localhost:${process.env.PORT ?? 4180}/runnel/?shotwin`)
await p.waitForTimeout(6000)
await p.screenshot({ path: `${process.argv[2] ?? 'w835'}-win.png` })
await b.close()
