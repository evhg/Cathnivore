// Plan item 996 line 7 probe: the D street's first lesson line ('WASD to move, mouse to look.'), a 2x crop round it.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
await p.goto(`${base}/nightshift/`)
await p.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
await p.goto(`${base}/nightshift/?play&class=gunslinger&rs=0.5`)
await p.waitForFunction(() => !!window.cathode?.job && window.cathode.stats.frames >= 3, null, { timeout: 200000 })
await p.waitForSelector('.hud-teach.on', { timeout: 60000 }).catch(() => console.log('no lesson line'))
await p.waitForTimeout(800)
const box = await p.locator('.hud-teach').boundingBox()
console.log(JSON.stringify(box))
if (box) await p.screenshot({ path: process.argv[2], clip: { x: box.x - 60, y: box.y - 30, width: box.width + 120, height: box.height + 60 } })
await b.close()
