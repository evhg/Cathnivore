import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: process.env.SCHEME ?? 'light' })
await p.goto('http://localhost:4180/runnel/')
await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, climbDone: true, seenHelp: true })))
await p.goto('http://localhost:4180/runnel/'); await p.waitForTimeout(2500)
await p.screenshot({ path: process.argv[2], clip: { x: 470, y: 240, width: 420, height: 300 } })
await b.close()
