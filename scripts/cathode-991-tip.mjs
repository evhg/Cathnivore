// Plan item 991 line 6 probe: the phone street held sideways (844x390), the move stick's 'FLICK UP: JUMP' tip shot at
// 3x around it, as cathode-hud.spec boots the street.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 })
await p.goto(`${base}/nightshift/`)
await p.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
await p.goto(`${base}/nightshift/?play&class=gunslinger&rs=0.5`)
await p.waitForFunction(() => !!window.cathode?.job && window.cathode.stats.frames >= 3, null, { timeout: 200000 })
await p.waitForSelector('.stick-tip:not(.gone)', { timeout: 30000 }).catch(() => {})
const box = await p.locator('.stick-tip').boundingBox()
console.log(JSON.stringify(box))
if (box) await p.screenshot({ path: process.argv[2], clip: { x: Math.max(0, box.x - 30), y: Math.max(0, box.y - 30), width: box.width + 60, height: box.height + 120 } })
await b.close()
