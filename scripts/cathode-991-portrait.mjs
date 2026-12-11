// Plan item 991 line 6 probe: the street HUD's portrait chip (phone held sideways, 844x390, and D), its image's source
// and a 3x crop round it, to check it is the 3D sculpt's baked face (item 957), not the flat 2D Cath.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [name, o] of [['P', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }], ['D', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }]]) {
  const p = await b.newPage(o)
  await p.goto(`${base}/nightshift/`)
  await p.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await p.goto(`${base}/nightshift/?play&class=gunslinger&rs=0.5`)
  await p.waitForFunction(() => !!window.cathode?.job && window.cathode.stats.frames >= 3, null, { timeout: 200000 })
  const box = await p.locator('.hud-cath-pic').boundingBox()
  console.log(name, JSON.stringify({ box, src: await p.evaluate(() => document.querySelector('.hud-cath-pic img')?.getAttribute('src') ?? document.querySelector('.hud-cath-pic')?.innerHTML.slice(0, 80)) }))
  if (box && process.argv[2]) await p.screenshot({ path: `${process.argv[2]}-${name}.png`, clip: { x: Math.max(0, box.x - 20), y: Math.max(0, box.y - 20), width: box.width + 200, height: box.height + 60 } })
  await p.close()
}
await b.close()
