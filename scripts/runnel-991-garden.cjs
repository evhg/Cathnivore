// Plan item 991 line 1: a 3x crop of the solved phone board round Bea's garden (does the water reach it?).
const { chromium } = require('/home/user/Cathnivore/node_modules/playwright')
;(async () => {
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 })
await p.goto('http://localhost:4180/runnel/?shotwin&nohelp'); await p.waitForTimeout(4000)
await p.screenshot({ path: process.argv[2], clip: { x: 220, y: 480, width: 170, height: 120 } })
await b.close() })()
